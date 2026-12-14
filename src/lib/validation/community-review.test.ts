import { describe, expect, it } from "vitest";
import { communityReviewFormToObject, communityReviewSchema, mediaKindFromPath, sniffMedia } from "./community-review";

const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

describe("免登入評論欄位", () => {
  const ok = { shopName: " 好毛巾 ", category: "towels", reportedOrigin: "unsure", body: "吊牌寫台灣製造，用了半年沒掉毛" };

  it("合格的資料會通過，店名去頭尾空白", () => {
    const r = communityReviewSchema.parse(communityReviewFormToObject(fd(ok)));
    expect(r.shopName).toBe("好毛巾");
    expect(r.shopSlug).toBeUndefined();
  });

  it("「不確定」是合法的等級；亂填的等級被擋", () => {
    expect(communityReviewSchema.safeParse({ ...ok, reportedOrigin: "unsure" }).success).toBe(true);
    const bad = communityReviewSchema.safeParse({ ...ok, reportedOrigin: "made_in_china" });
    expect(bad.success).toBe(false);
  });

  it("店名、種類必填；評論 10～2000 字", () => {
    expect(communityReviewSchema.safeParse({ ...ok, shopName: "  " }).success).toBe(false);
    expect(communityReviewSchema.safeParse({ ...ok, category: "" }).success).toBe(false);
    expect(communityReviewSchema.safeParse({ ...ok, body: "太短" }).success).toBe(false);
    expect(communityReviewSchema.safeParse({ ...ok, body: "字".repeat(2001) }).success).toBe(false);
  });

  it("壞掉的 shopSlug 當作沒填", () => {
    expect(communityReviewSchema.parse({ ...ok, shopSlug: "../x" }).shopSlug).toBeUndefined();
    expect(communityReviewSchema.parse({ ...ok, shopSlug: "sample-towel" }).shopSlug).toBe("sample-towel");
  });
});

describe("看檔頭判斷照片影片", () => {
  const bytes = (...xs: number[]) => new Uint8Array([...xs, ...new Array(16).fill(0)]);
  it("認得 JPG、PNG、WebP、MP4、MOV、WebM", () => {
    expect(sniffMedia(bytes(0xff, 0xd8, 0xff))?.mime).toBe("image/jpeg");
    expect(sniffMedia(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))?.mime).toBe("image/png");
    expect(sniffMedia(bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50))?.mime).toBe("image/webp");
    expect(sniffMedia(bytes(0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73))?.mime).toBe("video/mp4");
    expect(sniffMedia(bytes(0, 0, 0, 0x14, 0x66, 0x74, 0x79, 0x70, 0x71, 0x74))?.mime).toBe("video/quicktime");
    expect(sniffMedia(bytes(0x1a, 0x45, 0xdf, 0xa3))?.mime).toBe("video/webm");
  });
  it("HTML 改副檔名也認不出來", () => {
    expect(sniffMedia(new TextEncoder().encode("<html><script>alert(1)</script>"))).toBeNull();
  });
  it("路徑判斷照片或影片", () => {
    expect(mediaKindFromPath("x/1.mp4")).toBe("video");
    expect(mediaKindFromPath("x/1.webp")).toBe("image");
  });
});
