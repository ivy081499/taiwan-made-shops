import { describe, expect, it } from "vitest";
import { stripImageMetadata } from "./strip-metadata";

const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
const has = (b: Uint8Array | null, s: string) => Buffer.from(b ?? []).includes(Buffer.from(s));
const be32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const le32 = (n: number) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];

describe("照片去中繼資料", () => {
  it("PNG：拿掉 eXIf 與文字區塊，保留影像區塊", () => {
    const chunk = (type: string, data: number[]) => [...be32(data.length), ...ascii(type), ...data, 0, 0, 0, 0];
    const png = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
      ...chunk("IHDR", Array(13).fill(1)),
      ...chunk("eXIf", ascii("GPS-SECRET")),
      ...chunk("tEXt", ascii("Author\0me")),
      ...chunk("IDAT", [1, 2, 3]),
      ...chunk("IEND", []),
    ]);
    const out = stripImageMetadata(png, "image/png");
    expect(has(out, "GPS-SECRET")).toBe(false);
    expect(has(out, "Author")).toBe(false);
    expect(has(out, "IDAT")).toBe(true);
    expect(has(out, "IEND")).toBe(true);
  });

  it("WebP：拿掉 EXIF／XMP、清旗標、改正檔案大小", () => {
    const chunk = (type: string, data: number[]) => [...ascii(type), ...le32(data.length), ...data, ...(data.length & 1 ? [0] : [])];
    const body = [...ascii("WEBP"), ...chunk("VP8X", [0x0c, 0, 0, 0, 0, 0, 0, 0, 0, 0]), ...chunk("VP8L", [1, 2, 3, 4]), ...chunk("EXIF", ascii("GPS-SECRET")), ...chunk("XMP ", ascii("xmp"))];
    const webp = new Uint8Array([...ascii("RIFF"), ...le32(body.length), ...body]);
    const out = stripImageMetadata(webp, "image/webp")!;
    expect(has(out, "GPS-SECRET")).toBe(false);
    expect(has(out, "XMP ")).toBe(false);
    expect(out[20] & 0x0c).toBe(0); // VP8X 旗標
    expect(out[4] | (out[5] << 8) | (out[6] << 16)).toBe(out.length - 8);
  });

  it("壞掉的檔案回 null（伺服器拒收）", () => {
    expect(stripImageMetadata(new Uint8Array([0xff, 0xd8, 0x00, 0x00, 0x00]), "image/jpeg")).toBeNull();
    expect(stripImageMetadata(new Uint8Array([1, 2, 3]), "video/mp4")).toBeNull();
  });
});
