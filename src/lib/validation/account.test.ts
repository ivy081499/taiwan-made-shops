import { describe, expect, it } from "vitest";
import { deleteAccountSchema, fieldErrors, formToObject, nicknameSchema, onboardingSchema } from "./account";

describe("nicknameSchema", () => {
  it("接受 1～30 字並去掉前後空白", () => {
    expect(nicknameSchema.parse("  小明  ")).toBe("小明");
    expect(nicknameSchema.parse("會員a1b2c3")).toBe("會員a1b2c3");
    expect(nicknameSchema.safeParse("字".repeat(30)).success).toBe(true);
  });
  it("擋空白、超過 30 字、看不見的字元", () => {
    expect(nicknameSchema.safeParse("   ").success).toBe(false);
    expect(nicknameSchema.safeParse("字".repeat(31)).success).toBe(false);
    expect(nicknameSchema.safeParse(`小${String.fromCharCode(0x200b)}明`).success).toBe(false);
    expect(nicknameSchema.safeParse("小\n明").success).toBe(false);
  });
});

describe("onboardingSchema", () => {
  const ok = { displayName: "小明", acceptTerms: "on", acceptPrivacy: "on" };

  it("兩個都勾才通過", () => {
    expect(onboardingSchema.safeParse(ok).success).toBe(true);
  });

  it("少勾一個就不通過，錯誤訊息是中文", () => {
    const r = onboardingSchema.safeParse({ displayName: "小明", acceptTerms: "on" });
    expect(r.success).toBe(false);
    if (!r.success) expect(fieldErrors(r.error).acceptPrivacy).toBe("請閱讀並勾選同意隱私權政策");
  });

  it("勾選值不是 on 也不通過", () => {
    expect(onboardingSchema.safeParse({ ...ok, acceptTerms: "true" }).success).toBe(false);
  });
});

describe("deleteAccountSchema", () => {
  it("只接受確認值", () => {
    expect(deleteAccountSchema.safeParse({ confirm: "delete-my-account" }).success).toBe(true);
    expect(deleteAccountSchema.safeParse({ confirm: "yes" }).success).toBe(false);
    expect(deleteAccountSchema.safeParse({}).success).toBe(false);
  });
});

describe("formToObject", () => {
  it("同名欄位取第一個", () => {
    const f = new FormData();
    f.append("a", "1");
    f.append("a", "2");
    f.append("b", "x");
    expect(formToObject(f)).toEqual({ a: "1", b: "x" });
  });
});
