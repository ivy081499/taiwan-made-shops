// @vitest-environment node
// supabase/migrations 的檔案要和 docs/sql 正本一字不差（migrations/README.md：不要直接改 migrations）
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(import.meta.dirname, "..", "..");
const files = readdirSync(join(root, "supabase/migrations")).filter((f) => f.endsWith(".sql"));

describe("migrations 和 docs/sql 正本一致", () => {
  it("至少有 0001", () => {
    expect(files).toContain("0001_stage1_shops.sql");
  });
  it.each(files)("%s", (f) => {
    const a = readFileSync(join(root, "supabase/migrations", f), "utf8");
    const b = readFileSync(join(root, "docs/sql", f), "utf8");
    expect(a).toBe(b);
  });
});
