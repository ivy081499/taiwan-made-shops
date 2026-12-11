// check:tokens 的規則：src/app、src/components 不准寫死顏色
const PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const PREFIX =
  "bg|text|border|border-[trblxy]|ring|ring-offset|outline|divide|from|via|to|fill|stroke|decoration|accent|caret|shadow|placeholder";

export const RULES = [
  { name: "色碼 #xxx", re: /(?<![\w/&#-])#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})(?![\w-])/gi },
  { name: "rgb()/hsl()/oklch()", re: /\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/gi },
  {
    name: "Tailwind 預設色票",
    re: new RegExp(`(?<![\\w-])(?:${PREFIX})-(?:(?:${PALETTE})-\\d{2,3}|white|black)(?![\\w-])`, "g"),
  },
];

// 回傳 [{ line, rule, match }]
export function findViolations(text) {
  const out = [];
  text.split("\n").forEach((line, i) => {
    for (const rule of RULES) {
      for (const m of line.matchAll(rule.re)) out.push({ line: i + 1, rule: rule.name, match: m[0] });
    }
  });
  return out;
}

// 區塊（src/components/sections/）不准直接連資料庫
const SECTION_IMPORT = /(?:from\s+|import\s*\(\s*|require\(\s*)["'](?:@\/lib\/supabase|(?:\.\.\/)+lib\/supabase)(?:\/[^"']*)?["']/g;

export function findSectionImportViolations(text) {
  const out = [];
  text.split("\n").forEach((line, i) => {
    for (const m of line.matchAll(SECTION_IMPORT)) out.push({ line: i + 1, rule: "區塊 import @/lib/supabase", match: m[0] });
  });
  return out;
}
