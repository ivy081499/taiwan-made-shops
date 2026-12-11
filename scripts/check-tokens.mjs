// 擋下 src/app、src/components 裡寫死的顏色；樣式一律走 design tokens
// 另外擋 src/components/sections/ import @/lib/supabase（區塊只吃 props，不自己抓資料）
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { findSectionImportViolations, findViolations } from "./token-rules.mjs";

const ROOTS = ["src/app", "src/components"];
const EXT = /\.(tsx?|jsx?|css)$/;

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : EXT.test(p) ? [p] : [];
  });
}

let count = 0;
for (const file of ROOTS.flatMap(walk)) {
  for (const v of findViolations(readFileSync(file, "utf8"))) {
    console.error(`${file}:${v.line}  ${v.rule}：${v.match}`);
    count++;
  }
  if (file.replaceAll("\\", "/").includes("src/components/sections/")) {
    for (const v of findSectionImportViolations(readFileSync(file, "utf8"))) {
      console.error(`${file}:${v.line}  ${v.rule}：${v.match}`);
      count++;
    }
  }
}

if (count) {
  console.error(`\ncheck:tokens 失敗：${count} 處問題。顏色改用 src/styles/themes 的 tokens；區塊改成用 props 接資料。`);
  process.exit(1);
}
console.log("check:tokens 通過");
