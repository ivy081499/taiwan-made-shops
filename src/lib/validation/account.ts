import { z } from "zod";

// 帳號相關表單的 zod schema；前端（即時檢查）和 server action 共用同一份

// 控制字元與零寬字元：暱稱看起來一樣卻不同，或排版被弄亂。
// 用碼位範圍組字元類別，原始碼裡不放看不見的字元。
const INVISIBLE_RANGES: [number, number][] = [
  [0x00, 0x1f],
  [0x7f, 0x7f],
  [0x200b, 0x200f],
  [0x2028, 0x202e],
  [0x2060, 0x2064],
  [0xfeff, 0xfeff],
];
const hex = (n: number) => "\\u" + n.toString(16).padStart(4, "0");
const INVISIBLE = new RegExp(
  "[" + INVISIBLE_RANGES.map(([a, b]) => hex(a) + "-" + hex(b)).join("") + "]",
);

// 暱稱 1～30 字（和 profiles.display_name 的 check 一樣，用字元數算）
export const nicknameSchema = z
  .string()
  .trim()
  .refine((s) => [...s].length >= 1, "請填暱稱")
  .refine((s) => [...s].length <= 30, "暱稱最多 30 個字")
  .refine((s) => !INVISIBLE.test(s), "暱稱不能有看不見的字元");

// 勾選框沒勾時表單不會送這個欄位；兩個都要由使用者自己勾（不預設勾選）
const mustCheck = (message: string) => z.literal("on", { error: () => message });

export const onboardingSchema = z.object({
  displayName: nicknameSchema,
  acceptTerms: mustCheck("請閱讀並勾選同意使用者條款"),
  acceptPrivacy: mustCheck("請閱讀並勾選同意隱私權政策"),
  next: z.string().optional(),
});

export const nicknameFormSchema = z.object({ displayName: nicknameSchema });

// 刪除帳號：對話框按「確定刪除」時才會帶這個值
export const deleteAccountSchema = z.object({ confirm: z.literal("delete-my-account") });

export const reviewIdSchema = z.object({ reviewId: z.uuid() });

// FormData 轉成一般物件（同名欄位只取第一個；檔案略過）
export function formToObject(form: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of form.entries()) {
    if (typeof v === "string" && !(k in out)) out[k] = v;
  }
  return out;
}

// zod 錯誤轉成「欄位 → 第一則中文訊息」
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_");
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}
