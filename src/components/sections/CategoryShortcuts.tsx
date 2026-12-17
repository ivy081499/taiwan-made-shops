import Link from "next/link";
import type { Category } from "@/lib/types";
import { searchHref } from "./search-url";

export type CategoryShortcutsProps = { title: string; categories: Category[] };

// 類別捷徑：像商品目錄的索引，手機兩欄、桌機五欄
export function CategoryShortcuts({ title, categories }: CategoryShortcutsProps) {
  if (!categories.length) return null;
  return (
    <section aria-labelledby="home-categories">
      <h2 id="home-categories" className="mb-4 font-heading text-2xl font-bold">
        {title}
      </h2>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {categories.map((c) => (
          <li key={c.slug}>
            <Link
              href={searchHref({ categories: [c.slug] })}
              // 首頁類別預先載入搜尋結果，點了約 0.1 秒出結果（Ivy 12/17）；開發模式不會預載
              prefetch={true}
              className="flex min-h-12 items-center justify-between gap-2 rounded-lg border border-border-strong bg-surface px-3 py-2 text-base text-text hover:bg-surface-muted focus-visible:border-primary-strong active:border-primary-strong active:bg-primary-strong active:text-primary-contrast"
            >
              {c.name}
              <span aria-hidden="true">→</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
