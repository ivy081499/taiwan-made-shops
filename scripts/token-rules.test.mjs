import { describe, expect, it } from "vitest";
import { findSectionImportViolations, findViolations } from "./token-rules.mjs";

describe("check:tokens 規則", () => {
  it.each([
    ['className="bg-blue-600"'],
    ['className="text-gray-500 p-2"'],
    ['className="border-stone-200"'],
    ['className="bg-white"'],
    ['style={{ color: "#3d5a73" }}'],
    ['color: #fff;'],
    ["color: rgb(0 0 0);"],
    ["background: hsl(10 20% 30%);"],
  ])("擋下 %s", (line) => {
    expect(findViolations(line).length).toBeGreaterThan(0);
  });

  it.each([
    ['className="bg-primary text-text-muted border-border"'],
    ['href="/about#origin"'],
    ['href="/about#suggest"'],
    ['className="bg-surface shadow-card rounded-pill"'],
    ['const x = "&#123;"'],
  ])("放行 %s", (line) => {
    expect(findViolations(line)).toEqual([]);
  });
});

describe("check:tokens 區塊 import 規則", () => {
  it.each([
    ['import { createClient } from "@/lib/supabase/server";'],
    ["import x from '@/lib/supabase';"],
    ['import { y } from "../../lib/supabase/browser";'],
    ['const m = await import("@/lib/supabase/admin");'],
  ])("擋下 %s", (line) => {
    expect(findSectionImportViolations(line).length).toBeGreaterThan(0);
  });

  it.each([['import { getShops } from "@/lib/data/shops";'], ['import { Card } from "@/components/ui/Card";']])(
    "放行 %s",
    (line) => {
      expect(findSectionImportViolations(line)).toEqual([]);
    },
  );
});
