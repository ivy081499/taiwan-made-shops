"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { getSessionUser } from "@/lib/auth/server";
import { COPY_REPORT } from "@/lib/copy-report";
import { getProductBySlug } from "@/lib/data/products";
import { getShopBySlug } from "@/lib/data/shops";
import { hitRateLimit, ipFromHeaders } from "@/lib/ratelimit";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasSupabase } from "@/lib/supabase/env";
import { verifyTurnstile } from "@/lib/turnstile";
import { fieldErrors } from "@/lib/validation/account";
import {
  MAX_EVIDENCE_BYTES,
  MAX_EVIDENCE_FILES,
  addWorkdays,
  reportFormToObject,
  reportSchema,
  reporterEmailSchema,
  sniffEvidence,
} from "@/lib/validation/report";

// 檢舉（M10，spec/05-auth-admin.md「檢舉與下架流程」）。
// 登入者用自己的身分寫入（RLS「會員檢舉」）；沒登入的人過 Turnstile＋每 IP 每小時 5 次，再由伺服器用 service role 寫入。
// 證據檔一律由伺服器寫進私人桶 report-evidence（前端沒有寫入權限）。

export type ReportState = { ok?: boolean; message?: string; errors?: Record<string, string> };

const E = COPY_REPORT.errors;
const ANON_PER_HOUR = 5;
const BUCKET = "report-evidence";

async function readEvidence(formData: FormData) {
  const files = formData.getAll("evidence").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > MAX_EVIDENCE_FILES) return { error: E.tooManyFiles };
  if (files.reduce((n, f) => n + f.size, 0) > MAX_EVIDENCE_BYTES) return { error: E.filesTooBig };
  const out: { bytes: Uint8Array; mime: string; ext: string }[] = [];
  for (const f of files) {
    const bytes = new Uint8Array(await f.arrayBuffer());
    const type = sniffEvidence(bytes);
    if (!type) return { error: E.badFileType };
    out.push({ bytes, ...type });
  }
  return { files: out };
}

export async function submitReport(_prev: ReportState, formData: FormData): Promise<ReportState> {
  if (!hasSupabase) return { message: E.unavailable };
  const parsed = reportSchema.safeParse(reportFormToObject(formData));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const v = parsed.data;

  const session = await getSessionUser();
  if (!session) {
    const email = reporterEmailSchema.safeParse(v.reporterEmail);
    if (!email.success) return { errors: { reporterEmail: email.error.issues[0].message } };
  }

  // 檢舉對象：店家只收上架中的；商品頁的檢舉記在所屬店家，說明前面帶商品名
  let shopId: string | null = null;
  let details = v.details;
  if (v.targetType === "shop") {
    const shop = await getShopBySlug(v.shopSlug);
    if (!shop) return { message: E.targetNotFound };
    shopId = shop.id;
    if (v.productSlug) {
      const product = await getProductBySlug(v.productSlug);
      if (product && product.shop_id === shop.id) details = `商品「${product.name}」：${details}`.slice(0, 2000);
    }
  }

  const evidence = await readEvidence(formData);
  if ("error" in evidence) return { errors: { evidence: evidence.error! } };

  if (!session) {
    const h = await headers();
    const ip = ipFromHeaders(h);
    const token = String(formData.get("cf-turnstile-response") ?? "");
    if (!(await verifyTurnstile(token, ip))) return { message: E.turnstile };
    if (!(await hitRateLimit("report", ip, ANON_PER_HOUR, 3600))) return { message: E.rateLimited };
  }

  const admin = createAdminClient();
  const id = randomUUID();
  const paths: string[] = [];
  for (const [i, f] of evidence.files.entries()) {
    const path = `${id}/${i + 1}.${f.ext}`;
    const { error } = await admin.storage.from(BUCKET).upload(path, f.bytes, { contentType: f.mime, upsert: false });
    if (error) {
      if (paths.length) await admin.storage.from(BUCKET).remove(paths);
      return { message: E.saveFailed };
    }
    paths.push(path);
  }

  const row = {
    id,
    target_type: v.targetType,
    shop_id: shopId,
    review_id: v.targetType === "review" ? v.reviewId : null,
    reason: v.reason,
    details,
    evidence_paths: paths,
    due_at: addWorkdays(new Date()).toISOString(),
    reporter_is_shop_owner: v.isShopOwner,
  };
  const { error } = session
    ? await session.supabase.from("reports").insert({ ...row, reporter_id: session.user.id })
    : await admin.from("reports").insert({
        ...row,
        reporter_name: v.reporterName || null,
        reporter_email: v.reporterEmail,
      });
  if (error) {
    if (paths.length) await admin.storage.from(BUCKET).remove(paths);
    // 外鍵錯誤＝評論已經不在了
    return { message: error.code === "23503" ? E.targetNotFound : E.saveFailed };
  }
  return { ok: true };
}
