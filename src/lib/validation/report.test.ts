import { describe, expect, it } from "vitest";
import { addWorkdays, reportFormToObject, reportSchema, reporterEmailSchema, sniffEvidence } from "./report";

const fd = (o: Record<string, string>) => {
  const f = new FormData();
  Object.entries(o).forEach(([k, v]) => f.append(k, v));
  return f;
};
const BASE = { targetType: "shop", shopSlug: "abc", reason: "false_origin", details: "包裝背面寫中國製造，不是台灣製" };

describe("檢舉表單", () => {
  it("理由、10～2000 字、對象都要有", () => {
    expect(reportSchema.safeParse(reportFormToObject(fd(BASE))).success).toBe(true);
    expect(reportSchema.safeParse(reportFormToObject(fd({ ...BASE, details: "太短了" }))).success).toBe(false);
    expect(reportSchema.safeParse(reportFormToObject(fd({ ...BASE, details: "字".repeat(2001) }))).success).toBe(false);
    expect(reportSchema.safeParse(reportFormToObject(fd({ ...BASE, reason: "hate" }))).success).toBe(false);
    expect(reportSchema.safeParse(reportFormToObject(fd({ ...BASE, shopSlug: "" }))).success).toBe(false);
  });
  it("評論檢舉要帶評論 id", () => {
    const r = { ...BASE, targetType: "review", shopSlug: "" };
    expect(reportSchema.safeParse(reportFormToObject(fd({ ...r, reviewId: "x" }))).success).toBe(false);
    expect(
      reportSchema.safeParse(reportFormToObject(fd({ ...r, reviewId: "6f1e2d3c-1111-4222-8333-444455556666" }))).success,
    ).toBe(true);
  });
  it("沒登入要有正確的 Email", () => {
    expect(reporterEmailSchema.safeParse("").success).toBe(false);
    expect(reporterEmailSchema.safeParse("a@b").success).toBe(false);
    expect(reporterEmailSchema.safeParse("a@b.tw").success).toBe(true);
  });
});

describe("到期日：7 個工作天，跳過週六日（台灣時間）", () => {
  it("週一送出 → 下週三", () => {
    // 2026-12-14 是週一，台灣時間上午 10 點
    const due = addWorkdays(new Date("2026-12-14T02:00:00Z"));
    expect(due.toISOString()).toBe("2026-12-23T02:00:00.000Z");
  });
  it("週五晚上（台灣）送出 → 下下週一", () => {
    // 台灣 12/18 週五 23:00 ＝ UTC 15:00
    const due = addWorkdays(new Date("2026-12-18T15:00:00Z"));
    expect(due.toISOString()).toBe("2026-12-29T15:00:00.000Z");
  });
});

describe("證據檔看檔頭，不看副檔名", () => {
  it("認得 JPG、PNG、WebP、PDF", () => {
    expect(sniffEvidence(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.mime).toBe("image/jpeg");
    expect(sniffEvidence(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))?.mime).toBe("image/png");
    expect(sniffEvidence(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))?.mime).toBe("image/webp");
    expect(sniffEvidence(new TextEncoder().encode("%PDF-1.7"))?.mime).toBe("application/pdf");
  });
  it("HTML、SVG 改副檔名也擋", () => {
    expect(sniffEvidence(new TextEncoder().encode("<html><script>"))).toBeNull();
    expect(sniffEvidence(new TextEncoder().encode("<svg xmlns="))).toBeNull();
  });
});
