import Link from "next/link";
import { COPY } from "@/lib/copy";
import type { FilterChip } from "./search-url";

export type ActiveFiltersProps = { chips: FilterChip[]; clearHref: string };

// 已選條件列：每個條件一個可以按 × 移除的標籤，最後「清除全部」
export function ActiveFilters({ chips, clearHref }: ActiveFiltersProps) {
  if (!chips.length) return null;
  return (
    <ul aria-label="已選條件" className="flex flex-wrap items-center gap-2">
      {chips.map((c) => (
        <li key={c.key}>
          <Link
            href={c.href}
            scroll={false}
            aria-label={`移除條件：${c.label}`}
            className="inline-flex min-h-11 items-center gap-1 rounded-md border border-primary bg-primary-surface px-3 text-sm text-primary-strong hover:border-primary-strong"
          >
            {c.label}
            <span aria-hidden="true">×</span>
          </Link>
        </li>
      ))}
      <li>
        <Link href={clearHref} scroll={false} className="inline-flex min-h-11 items-center px-2 text-sm text-primary-strong underline-offset-4 hover:underline">
          {COPY.search.reset}
        </Link>
      </li>
    </ul>
  );
}
