import Link from "next/link";
import type { Category } from "@/lib/types";
import { searchHref } from "./search-url";

export type CategoryShortcutsProps = { title: string; categories: Category[] };

// 類別捷徑：手機橫向捲動，桌機換行排列
export function CategoryShortcuts({ title, categories }: CategoryShortcutsProps) {
  if (!categories.length) return null;
  return (
    <section aria-labelledby="home-categories">
      <h2 id="home-categories" className="mb-3 text-xl font-semibold">
        {title}
      </h2>
      <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
        {categories.map((c) => (
          <li key={c.slug} className="shrink-0">
            <Link
              href={searchHref({ categories: [c.slug] })}
              className="inline-flex min-h-11 items-center rounded-pill border border-border bg-surface px-4 text-sm text-text hover:bg-surface-muted"
            >
              {c.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
