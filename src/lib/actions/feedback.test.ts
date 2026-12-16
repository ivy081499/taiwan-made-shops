// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { submitFeedback } from "./feedback";
import { deleteFeedbackAction, setFeedbackStatusAction } from "./admin-feedback";
import { safePagePath } from "../validation/feedback";
import { COPY_FEEDBACK } from "../copy-feedback";

const m = vi.hoisted(() => {
  const single = vi.fn();
  const select = vi.fn(() => ({ eq: () => ({ single }), single }));
  const mutation = () => ({ eq: () => ({ select }) });
  const table = { insert: vi.fn(), select, delete: vi.fn(mutation), update: vi.fn(mutation) };
  const files = { upload: vi.fn(), remove: vi.fn() };
  const db = { from: () => table, storage: { from: () => files } };
  return { single, table, files, db, admin: vi.fn(), check: vi.fn(), limit: vi.fn() };
});
vi.mock("@/lib/supabase/env", () => ({ hasSupabase: true }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => m.db }));
vi.mock("@/lib/auth/admin", () => ({ adminOrNull: m.admin }));
vi.mock("@/lib/turnstile", () => ({ verifyTurnstile: m.check }));
vi.mock("@/lib/ratelimit", () => ({ hitRateLimit: m.limit, hashIp: () => "hashed", ipFromHeaders: () => "local" }));
vi.mock("next/headers", () => ({ headers: () => new Headers() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(to); } }));

const E = COPY_FEEDBACK.errors;
let fd: FormData;
beforeEach(() => {
  vi.clearAllMocks();
  fd = new FormData();
  fd.set("id", "12345678-1111-4111-8111-123456789abc");
  fd.set("status", "done");
  fd.set("body", "希望字體可以再大一點比較容易閱讀");
  fd.set("pagePath", "/search");
  m.admin.mockResolvedValue({ supabase: m.db });
  m.check.mockResolvedValue(true);
  m.limit.mockResolvedValue(true);
  m.files.upload.mockResolvedValue({});
  m.files.remove.mockResolvedValue({});
  m.table.insert.mockResolvedValue({});
  m.single.mockResolvedValue({ data: { media_paths: ["a.jpg"], status: "new" } });
});

it("來源頁不帶查詢或外站網址", () => {
  for (const path of ["/x?email=private", "//abc", "/a/..//abc", "/\\abc"]) expect(safePagePath(path)).toBeNull();
});
it("機器人、驗證失敗與限流都不寫入", async () => {
  fd.set("website", "bot");
  expect(await submitFeedback({}, fd)).toEqual({ ok: true });
  expect(m.check).not.toHaveBeenCalled();
  fd.delete("website");
  m.check.mockResolvedValueOnce(false);
  expect(await submitFeedback({}, fd)).toEqual({ message: E.turnstile });
  m.limit.mockResolvedValueOnce(false);
  expect(await submitFeedback({}, fd)).toEqual({ message: E.rateLimited });
  m.limit.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
  expect(await submitFeedback({}, fd)).toEqual({ message: E.dailyFull });
  expect(m.table.insert).not.toHaveBeenCalled();
});
it("看檔頭、移除 JPEG 註記、只寫入雜湊與私人附件路徑", async () => {
  fd.set("media", new File(["wrong"], "x.jpg"));
  expect(await submitFeedback({}, fd)).toEqual({ errors: { media: E.badFileType } });
  const jpg = [255,216,255,225,0,5,71,80,83,255,218,0,2,255,217];
  fd.set("media", new File([new Uint8Array(jpg)], "photo.jpg"));
  expect(await submitFeedback({}, fd)).toEqual({ ok: true });
  expect(m.files.upload.mock.calls[0][1]).toEqual(new Uint8Array([255,216,255,218,0,2,255,217]));
  expect(m.table.insert).toHaveBeenCalledWith(expect.objectContaining({
    ip_hash: "hashed", page_path: "/search", media_paths: [m.files.upload.mock.calls[0][0]],
  }));
});
it("寫入失敗時清掉已上傳的附件", async () => {
  fd.set("media", new File([new Uint8Array([26,69,223,163])], "x.webm"));
  m.table.insert.mockResolvedValueOnce({ error: true });
  expect(await submitFeedback({}, fd)).toEqual({ message: E.saveFailed });
  expect(m.files.remove).toHaveBeenCalledWith([m.files.upload.mock.calls[0][0]]);
});
it("非管理員不能處理或刪除", async () => {
  m.admin.mockResolvedValue(null);
  await deleteFeedbackAction(fd);
  await setFeedbackStatusAction(fd);
  expect(m.files.remove).not.toHaveBeenCalled();
  expect(m.table.delete).not.toHaveBeenCalled();
  expect(m.table.update).not.toHaveBeenCalled();
});
it("附件刪除失敗時保留紀錄供重試", async () => {
  m.files.remove.mockResolvedValueOnce({ error: true });
  await expect(deleteFeedbackAction(fd)).rejects.toThrow("failed=1");
  expect(m.table.delete).not.toHaveBeenCalled();
  await expect(deleteFeedbackAction(fd)).rejects.toThrow(/feedback$/);
  expect(m.table.delete).toHaveBeenCalledTimes(1);
});
it("管理員能標記處理狀態", async () => {
  await expect(setFeedbackStatusAction(fd)).rejects.toThrow(/feedback$/);
  expect(m.table.update).toHaveBeenCalledWith({ status: "done" });
});
