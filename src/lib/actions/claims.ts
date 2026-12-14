"use server";

import { randomInt, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth/server";
import { fetchPostText } from "@/lib/claim-fetch";
import { COPY_CLAIM } from "@/lib/copy-claim";
import { getMyClaim, isShopVerified } from "@/lib/data/claims";
import { getPublicShopLinks } from "@/lib/data/shop-details";
import { getShopBySlug } from "@/lib/data/shops";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasSupabase } from "@/lib/supabase/env";
import { fieldErrors } from "@/lib/validation/account";
import { MAX_EVIDENCE_BYTES, MAX_EVIDENCE_FILES, reporterEmailSchema, sniffEvidence } from "@/lib/validation/report";

// 認領（M11，spec/05-auth-admin.md「認領與店家後台」）。
// 文件：本人上傳到私人桶 claim-docs/<user_id>/，用本人身分寫 shop_claims。
// 社群驗證碼：驗證碼、抓貼文、找到的內容都由伺服器用 service role 寫（會員寫這些欄位資料庫會擋）。

export type ClaimState = { ok?: boolean; message?: string; errors?: Record<string, string> };

const E = COPY_CLAIM.errors;
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_DAYS = 7;

const contactSchema = z.object({
  shopSlug: z.string().trim().min(1).max(120),
  contactName: z.string().trim().min(1, "請填聯絡人姓名").max(60, "最多 60 個字"),
  contactEmail: reporterEmailSchema,
});

const get = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v : "";
};

async function loadTarget(slug: string) {
  if (!hasSupabase) return { error: E.unavailable } as const;
  const session = await getSessionUser();
  if (!session) return { error: E.notSignedIn } as const;
  const shop = await getShopBySlug(slug);
  if (!shop) return { error: E.saveFailed } as const;
  if (await isShopVerified(session.supabase, shop.id)) return { error: E.alreadyClaimed } as const;
  const mine = await getMyClaim(session.supabase, session.user.id, shop.id);
  return { session, shop, mine } as const;
}

async function readFiles(fd: FormData, field: string) {
  const files = fd.getAll(field).filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > MAX_EVIDENCE_FILES) return { error: E.tooManyFiles };
  if (files.reduce((n, f) => n + f.size, 0) > MAX_EVIDENCE_BYTES) return { error: E.filesTooBig };
  const out: { bytes: Uint8Array; mime: string; ext: string }[] = [];
  for (const f of files) {
    const bytes = new Uint8Array(await f.arrayBuffer());
    const t = sniffEvidence(bytes);
    if (!t) return { error: E.badFileType };
    out.push({ bytes, ...t });
  }
  return { files: out };
}

// 本人身分上傳到 claim-docs/<user_id>/（RLS 只准寫自己的資料夾）
async function uploadProofs(session: NonNullable<Awaited<ReturnType<typeof getSessionUser>>>, files: { bytes: Uint8Array; mime: string; ext: string }[]) {
  const paths: string[] = [];
  for (const f of files) {
    const path = `${session.user.id}/${randomUUID()}.${f.ext}`;
    const { error } = await session.supabase.storage.from("claim-docs").upload(path, f.bytes, { contentType: f.mime });
    if (error) return null;
    paths.push(path);
  }
  return paths;
}

export async function submitDocumentClaim(_prev: ClaimState, fd: FormData): Promise<ClaimState> {
  const parsed = contactSchema.safeParse({ shopSlug: get(fd, "shopSlug"), contactName: get(fd, "contactName"), contactEmail: get(fd, "contactEmail") });
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const note = get(fd, "proofNote").trim().slice(0, 1000) || null;
  const t = await loadTarget(parsed.data.shopSlug);
  if ("error" in t) return { message: t.error };
  if (t.mine?.status === "pending") return { message: E.pendingExists };

  const read = await readFiles(fd, "proof");
  if ("error" in read) return { errors: { proof: read.error! } };
  if (read.files.length === 0) return { errors: { proof: E.needProof } };
  const paths = await uploadProofs(t.session, read.files);
  if (!paths) return { message: E.saveFailed };

  const { error } = await t.session.supabase.from("shop_claims").insert({
    shop_id: t.shop.id,
    user_id: t.session.user.id,
    contact_name: parsed.data.contactName,
    contact_email: parsed.data.contactEmail,
    proof_paths: paths,
    proof_note: note,
    method: "documents",
  });
  if (error) {
    await t.session.supabase.storage.from("claim-docs").remove(paths);
    return { message: error.code === "23505" ? E.pendingExists : E.saveFailed };
  }
  revalidatePath(`/shops/${t.shop.slug}/claim`);
  return { ok: true };
}

function newCode() {
  let s = "";
  for (let i = 0; i < 8; i++) s += CODE_CHARS[randomInt(CODE_CHARS.length)];
  return s;
}

// 第 2 步：伺服器產生 8 碼驗證碼（一次性、7 天到期），連同選的帳號寫進申請
export async function startSocialClaim(_prev: ClaimState, fd: FormData): Promise<ClaimState> {
  const parsed = contactSchema.safeParse({ shopSlug: get(fd, "shopSlug"), contactName: get(fd, "contactName"), contactEmail: get(fd, "contactEmail") });
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const t = await loadTarget(parsed.data.shopSlug);
  if ("error" in t) return { message: t.error };
  if (t.mine?.status === "pending") return { message: E.pendingExists };
  const linkId = get(fd, "linkId");
  const link = (await getPublicShopLinks(t.shop.id)).find((l) => l.id === linkId);
  if (!link) return { errors: { linkId: E.noLink } };

  const admin = createAdminClient();
  for (let i = 0; i < 3; i++) {
    const { error } = await admin.from("shop_claims").insert({
      shop_id: t.shop.id,
      user_id: t.session.user.id,
      contact_name: parsed.data.contactName,
      contact_email: parsed.data.contactEmail,
      method: "social_post",
      verify_code: newCode(),
      code_expires_at: new Date(Date.now() + CODE_DAYS * 86400_000).toISOString(),
      verify_link_id: link.id,
    });
    if (!error) {
      revalidatePath(`/shops/${t.shop.slug}/claim`);
      return { ok: true };
    }
    // 驗證碼撞到才重試；同一人已有待審申請直接回報
    if (error.code !== "23505" || !`${error.message}`.includes("code")) return { message: error.code === "23505" ? E.pendingExists : E.saveFailed };
  }
  return { message: E.saveFailed };
}

// 第 3、4 步：申請人貼好後，伺服器去抓網址找驗證碼；抓不到就收截圖，交管理員人工比對
export async function checkSocialClaim(_prev: ClaimState, fd: FormData): Promise<ClaimState> {
  const t = await loadTarget(get(fd, "shopSlug"));
  if ("error" in t) return { message: t.error };
  const claim = t.mine;
  if (!claim || claim.status !== "pending" || claim.method !== "social_post") return { message: E.saveFailed };
  if (claim.code_used_at || !claim.code_expires_at || new Date(claim.code_expires_at).getTime() < Date.now()) return { message: E.codeExpired };

  const link = (await getPublicShopLinks(t.shop.id)).find((l) => l.id === claim.verify_link_id);
  if (!link) return { errors: { postUrl: E.noLink } };
  const postUrl = get(fd, "postUrl").trim();
  const read = await readFiles(fd, "screenshot");
  if ("error" in read) return { errors: { screenshot: read.error! } };

  const admin = createAdminClient();
  const result = await fetchPostText(link.url, postUrl);
  if (!result.ok && result.reason === "bad_url") return { errors: { postUrl: E.badUrl } };

  const found = result.ok && result.text.includes(claim.verify_code ?? "\u0000");
  if (found) {
    const i = result.text.indexOf(claim.verify_code!);
    const excerpt = result.text.slice(Math.max(0, i - 300), i + 300);
    const { error } = await admin
      .from("shop_claims")
      .update({ found_url: postUrl, found_text: excerpt, found_at: new Date().toISOString(), code_used_at: new Date().toISOString() })
      .eq("id", claim.id)
      .is("code_used_at", null);
    if (error) return { message: E.saveFailed };
    // TODO(M8／R2)：截圖存 R2 私人 key（snapshot_key）；R2 還沒開，先只存網址與文字
    return { ok: true, message: COPY_CLAIM.pendingFound };
  }

  // 抓不到（IG、FB 常見）或沒找到：有截圖就交人工比對
  if (read.files.length === 0) return { message: E.notFoundCode };
  const paths = await uploadProofs(t.session, read.files);
  if (!paths) return { message: E.saveFailed };
  const { error } = await admin
    .from("shop_claims")
    .update({ proof_paths: paths, found_url: postUrl, code_used_at: new Date().toISOString() })
    .eq("id", claim.id)
    .is("code_used_at", null);
  if (error) return { message: E.saveFailed };
  return { ok: true, message: COPY_CLAIM.pendingManual };
}
