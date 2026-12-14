import { describe, expect, it } from "vitest";
import { isBadReview, needsEvidence, reviewFormToObject, reviewSchema } from "./review";

const fd = (o: Record<string, string>) => {
  const f = new FormData();
  Object.entries(o).forEach(([k, v]) => f.append(k, v));
  return f;
};
const BASE = { shopSlug: "abc", quality: "4", reportedOrigin: "made_in_taiwan", body: "毛巾很吸水，洗了十次沒掉毛" };
const parse = (o: Record<string, string> = {}) => reviewSchema.safeParse(reviewFormToObject(fd({ ...BASE, ...o })));

describe("評論表單", () => {
  it("星等、類別、10～2000 字", () => {
    expect(parse().success).toBe(true);
    expect(parse({ quality: "" }).success).toBe(false);
    expect(parse({ quality: "6" }).success).toBe(false);
    expect(parse({ reportedOrigin: "" }).success).toBe(false);
    expect(parse({ body: "太短" }).success).toBe(false);
    expect(parse({ purchaseNote: "字".repeat(201) }).success).toBe(false);
  });
});

describe("證據規則（和 check_review_evidence 一樣）", () => {
  it("非台灣製造一定要證據", () => {
    expect(needsEvidence("not_taiwan", ["made_in_taiwan", "not_taiwan"])).toBe(true);
  });
  it("回報的類別不在標示裡要證據；在標示裡或不確定不用", () => {
    expect(needsEvidence("taiwan_brand", ["made_in_taiwan"])).toBe(true);
    expect(needsEvidence("made_in_taiwan", ["made_in_taiwan"])).toBe(false);
    expect(needsEvidence("unsure", ["made_in_taiwan"])).toBe(false);
  });
});

describe("好評區與負評區", () => {
  it("預設 2 星以下是負評；改界線後跟著變", () => {
    expect(isBadReview(2, 2)).toBe(true);
    expect(isBadReview(3, 2)).toBe(false);
    expect(isBadReview(3, 3)).toBe(true);
  });
});
