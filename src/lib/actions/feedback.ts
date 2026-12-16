"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { COPY_FEEDBACK } from "@/lib/copy-feedback";
import { stripImageMetadata } from "@/lib/media/strip-metadata";
import { hashIp, hitRateLimit, ipFromHeaders } from "@/lib/ratelimit";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasSupabase } from "@/lib/supabase/env";
import { verifyTurnstile } from "@/lib/turnstile";
import { fieldErrors } from "@/lib/validation/account";
import { sniffMedia } from "@/lib/validation/community-review";
import {
  FEEDBACK_BUCKET,
  FEEDBACK_MAX_BYTES,
  FEEDBACK_MAX_FILES,
  FEEDBACK_MAX_VIDEOS,
  FEEDBACK_PER_DAY,
  FEEDBACK_PER_IP_HOUR,
  feedbackFormToObject,
  feedbackSchema,
} from "@/lib/validation/feedback";

// 網站建議（12/16，spec/07-security.md「網站建議灌爆」）。前端沒有寫入權限：
// 這裡擋 honeypot、看檔頭、照片去 EXIF、過 Turnstile、同 IP 每小時 3 則、全站每天 100 則，再用 service role 寫入。

export type FeedbackState = { ok?: boolean; message?: string; errors?: Record<string, string> };

const E = COPY_FEEDBACK.errors;

async function readMedia(formData: FormData) {
  const files = formData.getAll("media").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > FEEDBACK_MAX_FILES) return { error: E.tooManyFiles };
  if (files.reduce((n, f) => n + f.size, 0) > FEEDBACK_MAX_BYTES) return { error: E.filesTooBig };
  const out: { bytes: Uint8Array; mime: string; ext: string }[] = [];
  for (const f of files) {
    const raw = new Uint8Array(await f.arrayBuffer());
    const type = sniffMedia(raw);
    if (!type) return { error: E.badFileType };
    const bytes = type.kind === "image" ? stripImageMetadata(raw, type.mime) : raw;
    if (!bytes) return { error: E.badFileType };
    out.push({ bytes, mime: type.mime, ext: type.ext });
  }
  if (out.filter((f) => f.mime.startsWith("video/")).length > FEEDBACK_MAX_VIDEOS) return { error: E.tooManyVideos };
  return { files: out };
}

export async function submitFeedback(_prev: FeedbackState, formData: FormData): Promise<FeedbackState> {
  const parsed = feedbackSchema.safeParse(feedbackFormToObject(formData));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const v = parsed.data;

  // honeypot：真人看不到這格，被填了就當作成功但不存
  if (String(formData.get("website") ?? "") !== "") return { ok: true };
  if (!hasSupabase) return { message: E.unavailable };

  const media = await readMedia(formData);
  if ("error" in media) return { errors: { media: media.error! } };

  const h = await headers();
  const ip = ipFromHeaders(h);
  const token = String(formData.get("cf-turnstile-response") ?? "");
  if (!(await verifyTurnstile(token, ip))) return { message: E.turnstile };
  if (!(await hitRateLimit("site_feedback", ip, FEEDBACK_PER_IP_HOUR, 3600))) return { message: E.rateLimited };
  if (!(await hitRateLimit("site_feedback_day", "all", FEEDBACK_PER_DAY, 86400))) return { message: E.dailyFull };

  const admin = createAdminClient();
  const id = randomUUID();
  const paths: string[] = [];
  for (const [i, f] of media.files.entries()) {
    const path = `${id}/${i + 1}.${f.ext}`;
    const { error } = await admin.storage.from(FEEDBACK_BUCKET).upload(path, f.bytes, { contentType: f.mime, upsert: false });
    if (error) {
      if (paths.length) await admin.storage.from(FEEDBACK_BUCKET).remove(paths);
      return { message: E.saveFailed };
    }
    paths.push(path);
  }

  const { error } = await admin.from("site_feedback").insert({
    id,
    body: v.body,
    page_path: v.pagePath,
    contact_email: v.contactEmail,
    media_paths: paths,
    ip_hash: ip ? hashIp(ip) : null,
    user_agent: (h.get("user-agent") ?? "").slice(0, 300) || null,
  });
  if (error) {
    if (paths.length) await admin.storage.from(FEEDBACK_BUCKET).remove(paths);
    return { message: E.saveFailed };
  }
  return { ok: true };
}
