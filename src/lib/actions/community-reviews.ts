"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { COPY_COMMUNITY_REVIEW } from "@/lib/copy-community-review";
import { getCategories } from "@/lib/data/categories";
import { REVIEW_MEDIA_BUCKET } from "@/lib/data/community-reviews";
import { getShopBySlug } from "@/lib/data/shops";
import { stripImageMetadata } from "@/lib/media/strip-metadata";
import { hashIp, hitRateLimit, ipFromHeaders } from "@/lib/ratelimit";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasSupabase } from "@/lib/supabase/env";
import { verifyTurnstile } from "@/lib/turnstile";
import { fieldErrors } from "@/lib/validation/account";
import {
  MAX_MEDIA_BYTES,
  MAX_MEDIA_FILES,
  communityReviewFormToObject,
  communityReviewSchema,
  sniffMedia,
} from "@/lib/validation/community-review";

// 免登入評論（12/15，spec/02-pages.md 流程 B）。前端沒有寫入權限：
// 這裡過 Turnstile 與每 IP 每小時 5 則，再用 service role 上傳照片影片、寫 community_reviews。

export type CommunityReviewState = { ok?: boolean; shopSlug?: string | null; message?: string; errors?: Record<string, string> };

const E = COPY_COMMUNITY_REVIEW.errors;
const PER_HOUR = 5;

async function readMedia(formData: FormData) {
  const files = formData.getAll("media").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > MAX_MEDIA_FILES) return { error: E.tooManyFiles };
  if (files.reduce((n, f) => n + f.size, 0) > MAX_MEDIA_BYTES) return { error: E.filesTooBig };
  const out: { bytes: Uint8Array; mime: string; ext: string }[] = [];
  for (const f of files) {
    const raw = new Uint8Array(await f.arrayBuffer());
    const type = sniffMedia(raw);
    if (!type) return { error: E.badFileType };
    const bytes = type.kind === "image" ? stripImageMetadata(raw, type.mime) : raw;
    if (!bytes) return { error: E.badFileType };
    out.push({ bytes, mime: type.mime, ext: type.ext });
  }
  return { files: out };
}

// 店名對得上站上已上架的店才掛上去：帶 shopSlug 時以它為準，否則找店名完全相同（不分大小寫）且只有一家的
async function matchShop(name: string, slug?: string): Promise<{ id: string; slug: string } | null> {
  if (slug) {
    const shop = await getShopBySlug(slug);
    return shop ? { id: shop.id, slug: shop.slug } : null;
  }
  const { data } = await createAdminClient()
    .from("shops")
    .select("id, slug")
    .eq("status", "published")
    .ilike("name", name.replace(/[\\%_]/g, (c) => `\\${c}`))
    .limit(2);
  return data && data.length === 1 ? (data[0] as { id: string; slug: string }) : null;
}

export async function submitCommunityReview(_prev: CommunityReviewState, formData: FormData): Promise<CommunityReviewState> {
  const parsed = communityReviewSchema.safeParse(communityReviewFormToObject(formData));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  if (!hasSupabase) return { message: E.unavailable };
  const v = parsed.data;

  const categories = await getCategories();
  if (!categories.some((c) => c.slug === v.category && c.parent_slug)) return { errors: { category: E.badCategory } };

  const media = await readMedia(formData);
  if ("error" in media) return { errors: { media: media.error! } };

  const ip = ipFromHeaders(await headers());
  const token = String(formData.get("cf-turnstile-response") ?? "");
  if (!(await verifyTurnstile(token, ip))) return { message: E.turnstile };
  if (!(await hitRateLimit("community_review", ip, PER_HOUR, 3600))) return { message: E.rateLimited };

  const shop = await matchShop(v.shopName, v.shopSlug);
  const admin = createAdminClient();
  const id = randomUUID();
  const paths: string[] = [];
  for (const [i, f] of media.files.entries()) {
    const path = `${id}/${i + 1}.${f.ext}`;
    const { error } = await admin.storage.from(REVIEW_MEDIA_BUCKET).upload(path, f.bytes, { contentType: f.mime, upsert: false });
    if (error) {
      if (paths.length) await admin.storage.from(REVIEW_MEDIA_BUCKET).remove(paths);
      return { message: E.saveFailed };
    }
    paths.push(path);
  }

  const { error } = await admin.from("community_reviews").insert({
    id,
    shop_id: shop?.id ?? null,
    shop_name: v.shopName,
    category: v.category,
    reported_origin: v.reportedOrigin,
    body: v.body,
    media_paths: paths,
    ip_hash: ip ? hashIp(ip) : null,
  });
  if (error) {
    if (paths.length) await admin.storage.from(REVIEW_MEDIA_BUCKET).remove(paths);
    return { message: E.saveFailed };
  }
  if (shop) revalidatePath(`/shops/${shop.slug}`);
  return { ok: true, shopSlug: shop?.slug ?? null };
}
