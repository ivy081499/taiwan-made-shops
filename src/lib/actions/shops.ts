"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getSessionUser } from "@/lib/auth/server";
import { COPY_SHOP_NEW } from "@/lib/copy-shop-new";
import { needsOnboarding } from "@/lib/data/me";
import { searchShops } from "@/lib/data/shops";
import { verifyTurnstile } from "@/lib/turnstile";
import { fieldErrors } from "@/lib/validation/account";
import { newShopFormToObject, newShopSchema, randomShopSlug, toLinkRows, toShopRow } from "@/lib/validation/shop-new";

// 路人新增店家（M9）：送出後馬上上架、標「未確認」。
// 一律用帶登入 cookie 的 client 寫入，RLS「會員新增未確認店家」與每天 5 家的 trigger 是最後一道關。

export type SimilarShop = { slug: string; name: string; county: string | null };

export type NewShopState = {
  ok?: boolean;
  slug?: string;
  message?: string;
  errors?: Record<string, string>;
  similar?: SimilarShop[];
  warning?: string;
};

const E = COPY_SHOP_NEW.errors;
const UNIQUE_VIOLATION = "23505";
const RLS_VIOLATION = "42501";

type DbError = { code?: string; message?: string; details?: string } | null;

// 資料庫錯誤碼翻成中文（raise exception 的訊息、Postgres 錯誤碼）
export async function shopErrorMessage(error: NonNullable<DbError>): Promise<string> {
  const msg = `${error.message ?? ""} ${error.details ?? ""}`;
  if (msg.includes("rate_limited")) return E.rateLimited;
  if (msg.includes("bad_category")) return E.badCategory;
  if (error.code === UNIQUE_VIOLATION && msg.includes("tax_id")) return E.duplicateTaxId;
  if (error.code === RLS_VIOLATION) return E.cannotPost;
  return E.saveFailed;
}

async function findSimilar(name: string): Promise<SimilarShop[]> {
  try {
    const { shops } = await searchShops({ q: name });
    return shops.slice(0, 5).map((s) => ({ slug: s.slug, name: s.name, county: s.county }));
  } catch {
    return [];
  }
}

export async function createShop(_prev: NewShopState, formData: FormData): Promise<NewShopState> {
  const parsed = newShopSchema.safeParse(newShopFormToObject(formData));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const v = parsed.data;

  const session = await getSessionUser();
  if (!session) return { message: E.notSignedIn };
  const { supabase, user } = session;
  if (await needsOnboarding(supabase, user.id)) return { message: E.needsOnboarding };

  // 送出前先列相似店名；使用者按「還是要送出」才繼續（這一步不消耗 Turnstile）
  if (formData.get("confirmSimilar") !== "on") {
    const similar = await findSimilar(v.name);
    if (similar.length > 0) return { similar };
  }

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
  if (!(await verifyTurnstile(v.turnstileToken, ip))) return { message: E.turnstile };

  // slug 撞到就換一個再試（隨機 10 碼，實際上幾乎不會撞）
  let shopId: string | null = null;
  let slug = "";
  for (let attempt = 0; attempt < 3 && !shopId; attempt++) {
    slug = randomShopSlug();
    const { data, error } = await supabase.from("shops").insert(toShopRow(v, user.id, slug)).select("id").single();
    if (!error) {
      shopId = (data as { id: string }).id;
      break;
    }
    const slugTaken = error.code === UNIQUE_VIOLATION && `${error.message} ${error.details}`.includes("slug");
    if (!slugTaken) return { message: await shopErrorMessage(error) };
  }
  if (!shopId) return { message: E.saveFailed };

  let warning: string | undefined;
  const links = toLinkRows(v, shopId, user.id);
  if (links.length) {
    const { error } = await supabase.from("shop_links").insert(links);
    if (error) warning = E.linkFailed;
  }

  revalidatePath("/me");
  revalidatePath("/search");
  revalidatePath("/");
  return { ok: true, slug, warning };
}
