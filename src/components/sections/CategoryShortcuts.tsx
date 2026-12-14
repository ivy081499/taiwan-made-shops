import Link from "next/link";
import type { Category } from "@/lib/types";
import { searchHref } from "./search-url";

export type CategoryShortcutsProps = { title: string; categories: Category[] };

// 類別捷徑：像商品目錄的索引，手機兩欄、桌機四欄
export function CategoryShortcuts({ title, categories }: CategoryShortcutsProps) {
  if (!categories.length) return null;
  return (
    <section aria-labelledby="home-categories">
      <h2 id="home-categories" className="mb-4 font-heading text-2xl font-bold">
        {title}
      </h2>
      <ul className="grid grid-cols-2 border-t border-border sm:grid-cols-3 lg:grid-cols-5">
        {categories.map((c) => (
          <li key={c.slug} className="border-b border-border">
            <Link
              href={searchHref({ categories: [c.slug] })}
              className="flex min-h-12 items-center px-1 text-base text-text hover:text-primary-strong hover:underline hover:underline-offset-4"
            >
              {c.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
