// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { COPY_COMMUNITY_REVIEW } from "@/lib/copy-community-review";
import { submitCommunityReview } from "./community-reviews";

const { upload, insert } = vi.hoisted(() => ({ upload: vi.fn(), insert: vi.fn() }));
vi.mock("@/lib/supabase/env", () => ({ hasSupabase: true }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ from: () => ({ insert }), storage: { from: () => ({ upload }) } }),
}));
vi.mock("@/lib/data/categories", () => ({ getCategories: () => [{ slug: "towels", parent_slug: "daily" }] }));
vi.mock("@/lib/data/community-reviews", () => ({ REVIEW_MEDIA_BUCKET: "review-media" }));
vi.mock("@/lib/data/shops", () => ({ getShopBySlug: () => null }));
vi.mock("@/lib/turnstile", () => ({ verifyTurnstile: () => true }));
vi.mock("@/lib/ratelimit", () => ({ hitRateLimit: () => true, ipFromHeaders: () => null }));
vi.mock("next/headers", () => ({ headers: () => new Headers() }));

let fd: FormData;
beforeEach(() => {
  vi.clearAllMocks();
  upload.mockResolvedValue({});
  insert.mockResolvedValue({});
  fd = new FormData();
  fd.set("shopName", "測試店");
  fd.set("shopSlug", "sample");
  fd.set("category", "towels");
  fd.set("reportedOrigin", "unsure");
  fd.set("body", "這是一則超過十個字的測試評論");
});

it("依檔頭去掉 JPEG APP1 EXIF，影片原樣上傳", async () => {
  const scan = [0xff, 0xda, 0, 2, 1, 2, 0xff, 0xd9];
  const jpeg = Uint8Array.of(0xff, 0xd8, 0xff, 0xe1, 0, 11, ...new TextEncoder().encode("Exif\0\0GPS"), ...scan);
  const video = Uint8Array.of(0x1a, 0x45, 0xdf, 0xa3, 1, 2);
  fd.append("media", new File([jpeg], "fake.mp4", { type: "video/mp4" }));
  fd.append("media", new File([video], "clip.webm"));
  expect(await submitCommunityReview({}, fd)).toMatchObject({ ok: true });
  expect(upload.mock.calls.map((call) => call[1])).toEqual([Uint8Array.of(0xff, 0xd8, ...scan), video]);
});

it("JPEG 有檔頭但 EXIF 區段截斷時，整批拒收", async () => {
  fd.append("media", new File([Uint8Array.of(0x1a, 0x45, 0xdf, 0xa3)], "clip.webm"));
  fd.append("media", new File([Uint8Array.of(0xff, 0xd8, 0xff, 0xe1, 0, 20)], "bad.jpg"));
  expect(await submitCommunityReview({}, fd)).toEqual({ errors: { media: COPY_COMMUNITY_REVIEW.errors.badFileType } });
  expect(upload).not.toHaveBeenCalled();
  expect(insert).not.toHaveBeenCalled();
});
