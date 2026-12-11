#!/usr/bin/env node
// 擋過時用語：讀 scripts/banned-terms.txt，掃 docs/、src/、supabase/、scripts/ 和 README.md。
// 用法：node scripts/check-spec.mjs（npm run check:spec）。有找到就列出檔名、行號並以 1 結束。
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.cwd();
const listFile = join(root, 'scripts', 'banned-terms.txt');
const self = new Set([listFile, join(root, 'scripts', 'check-spec.mjs')]);
const terms = readFileSync(listFile, 'utf8')
  .split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
  .map((l) => (l.startsWith('re:') ? { label: l, re: new RegExp(l.slice(3)) } : { label: l, re: null, text: l }));

const exts = /\.(md|mdx|sql|ts|tsx|js|mjs|cjs|json|css|txt|ya?ml)$/;
const skipDirs = new Set(['node_modules', '.next', '.git', 'dist', 'coverage', 'raw', 'cache']);
const files = [];
function walk(dir) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) { if (!skipDirs.has(name)) walk(p); }
    else if (exts.test(name) && !self.has(p)) files.push(p);
  }
}
for (const d of ['docs', 'src', 'supabase', 'scripts']) walk(join(root, d));
if (existsSync(join(root, 'README.md'))) files.push(join(root, 'README.md'));

let hits = 0;
for (const f of files) {
  const lines = readFileSync(f, 'utf8').split('\n');
  lines.forEach((line, i) => {
    for (const t of terms) {
      if (t.re ? t.re.test(line) : line.includes(t.text)) {
        hits++;
        console.log(`${relative(root, f)}:${i + 1}  過時用語「${t.label}」  ${line.trim().slice(0, 80)}`);
      }
    }
  });
}
if (hits) {
  console.log(`\ncheck:spec 失敗：${hits} 處過時用語。改成 docs/DECISIONS.md 的現行說法再提交。`);
  process.exit(1);
}
console.log(`check:spec 通過（掃了 ${files.length} 個檔，${terms.length} 個過時用語）`);
