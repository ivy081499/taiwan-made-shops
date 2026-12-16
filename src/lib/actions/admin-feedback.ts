"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { adminOrNull } from "@/lib/auth/admin";
import { FEEDBACK_BUCKET } from "@/lib/validation/feedback";

// 後台網站建議（12/16）：改狀態、刪除（附件一起刪）。用管理員自己的身分，RLS 只放行管理員。
const id = z.string().uuid();
const get = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v : "";
};

export async function setFeedbackStatusAction(fd: FormData): Promise<void> {
  const p = z.object({ id, status: z.enum(["new", "done"]) }).safeParse({ id: get(fd, "id"), status: get(fd, "status") });
  const admin = await adminOrNull();
  if (!p.success || !admin) return;
  const { error } = await admin.supabase.from("site_feedback").update({ status: p.data.status }).eq("id", p.data.id).select("id").single();
  if (error) redirect("/admin/feedback?failed=1");
  revalidatePath("/admin/feedback");
  redirect("/admin/feedback" + (p.data.status === "new" ? "?tab=done" : ""));
}

export async function deleteFeedbackAction(fd: FormData): Promise<void> {
  const p = id.safeParse(get(fd, "id"));
  const admin = await adminOrNull();
  if (!p.success || !admin) return;
  const { data, error } = await admin.supabase.from("site_feedback").select("media_paths,status").eq("id", p.data).single();
  if (error || !data) redirect("/admin/feedback?failed=1");
  const paths = data.media_paths as string[];
  if (paths.length) {
    const removed = await admin.supabase.storage.from(FEEDBACK_BUCKET).remove(paths);
    if (removed.error) redirect("/admin/feedback?failed=1");
  }
  const deleted = await admin.supabase.from("site_feedback").delete().eq("id", p.data).select("id").single();
  if (deleted.error) redirect("/admin/feedback?failed=1");
  revalidatePath("/admin/feedback");
  redirect("/admin/feedback" + (data.status === "done" ? "?tab=done" : ""));
}
