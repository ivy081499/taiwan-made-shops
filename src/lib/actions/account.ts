"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { COPY_ACCOUNT } from "@/lib/copy-account";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/lib/auth/legal";
import { safeNextPath } from "@/lib/auth/routes";
import { getSessionUser } from "@/lib/auth/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  deleteAccountSchema,
  fieldErrors,
  formToObject,
  nicknameFormSchema,
  onboardingSchema,
  reviewIdSchema,
} from "@/lib/validation/account";

// 帳號相關的寫入（M7）。每個 action 開頭都重新確認登入的是誰，不信任表單帶來的 user id。

export type AccountFormState = {
  ok?: boolean;
  message?: string;
  errors?: Record<string, string>;
  next?: string;
};

const E = COPY_ACCOUNT.errors;
// Postgres unique_violation：同一版本已經同意過，當成成功
const UNIQUE_VIOLATION = "23505";

// 第一次設定：暱稱＋同意兩份文件（寫 terms_acceptances，再設 onboarded_at）
export async function completeOnboarding(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const parsed = onboardingSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };

  const session = await getSessionUser();
  if (!session) return { message: E.notSignedIn };
  const { supabase, user } = session;

  const terms = await supabase
    .from("terms_acceptances")
    .insert({ user_id: user.id, terms_version: TERMS_VERSION, privacy_version: PRIVACY_VERSION });
  if (terms.error && terms.error.code !== UNIQUE_VIOLATION) return { message: E.saveFailed };

  const { data: profile, error: readError } = await supabase
    .from("profiles")
    .select("onboarded_at")
    .eq("id", user.id)
    .maybeSingle();
  if (readError || !profile) return { message: E.saveFailed };

  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: parsed.data.displayName,
      ...(profile.onboarded_at ? {} : { onboarded_at: new Date().toISOString() }),
    })
    .eq("id", user.id);
  if (error) return { message: E.saveFailed };

  revalidatePath("/me");
  return { ok: true, next: safeNextPath(parsed.data.next) };
}

export async function updateNickname(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const parsed = nicknameFormSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };

  const session = await getSessionUser();
  if (!session) return { message: E.notSignedIn };

  const { error } = await session.supabase
    .from("profiles")
    .update({ display_name: parsed.data.displayName })
    .eq("id", session.user.id);
  if (error) return { message: E.saveFailed };

  revalidatePath("/me");
  return { ok: true };
}

// 刪除自己的一則評論（RLS 也只允許本人或管理員刪）
// TODO(M8)：評論的照片影片在 R2，刪評論時要一起刪檔（spec/04-media.md），等 R2 介面做好再補。
export async function deleteMyReview(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const parsed = reviewIdSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { message: E.invalid };

  const session = await getSessionUser();
  if (!session) return { message: E.notSignedIn };

  const { error, count } = await session.supabase
    .from("reviews")
    .delete({ count: "exact" })
    .eq("id", parsed.data.reviewId)
    .eq("user_id", session.user.id);
  if (error || !count) return { message: E.deleteFailed };

  revalidatePath("/me");
  return { ok: true };
}

/**
 * 刪除帳號（spec/07-security.md「個資」、spec/10-pending.md：評論先一併隱藏，律師確認後再調整）。
 * 1. 用登入 cookie 確認是本人；2. service role 把本人公開中的評論改成隱藏、暱稱改成「已刪除的會員」；
 * 3. Supabase Auth 軟刪除（Email 等登入資料會被清掉、帳號不能再登入；資料列保留，評論才不會被連帶刪除）；
 * 4. 清掉這台裝置的登入 cookie，回首頁。
 */
export async function deleteAccount(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const parsed = deleteAccountSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { message: E.invalid };

  const session = await getSessionUser();
  if (!session) return { message: E.notSignedIn };
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return { message: E.deleteAccountUnavailable };

  const userId = session.user.id;
  const admin = createAdminClient();

  const hide = await admin
    .from("reviews")
    .update({ status: "hidden", status_reason: "作者已刪除帳號" })
    .eq("user_id", userId)
    .eq("status", "published");
  if (hide.error) return { message: E.deleteAccountUnavailable };

  const profile = await admin
    .from("profiles")
    .update({ display_name: "已刪除的會員", avatar_url: null })
    .eq("id", userId);
  if (profile.error) return { message: E.deleteAccountUnavailable };

  const removed = await admin.auth.admin.deleteUser(userId, true);
  if (removed.error) return { message: E.deleteAccountUnavailable };

  await session.supabase.auth.signOut({ scope: "local" });
  redirect("/");
}
