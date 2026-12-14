import Link from "next/link";
import { OriginBadge } from "@/components/ui/OriginBadge";
import type { OriginLevel } from "@/lib/types";
import { searchHref } from "./search-url";

export type OriginLevelCardsProps = {
  title: string;
  items: readonly { level: OriginLevel; body: string }[];
  moreLabel: string;
};

// 產地等級：由高到低排成一條刻度；前三級點了 → /search?origin=，「非台灣製造」只有說明
export function OriginLevelCards({ title, items, moreLabel }: OriginLevelCardsProps) {
  return (
    <section aria-labelledby="home-origin" className="rounded-xl border border-border bg-surface p-6 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="home-origin" className="font-heading text-2xl font-bold">
          {title}
        </h2>
        <Link href="/about#origin" className="inline-flex min-h-11 items-center text-sm text-primary-strong underline underline-offset-4">
          {moreLabel}
        </Link>
      </div>
      <ol className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0">
        {items.map(({ level, body }, i) => {
          const inner = (
            <>
              <OriginBadge level={level} />
              <p className="mt-3 text-sm text-text-muted">{body}</p>
            </>
          );
          return (
            <li key={level} className="border-t-2 border-border pt-4 lg:pr-6 [&:first-child]:border-primary">
              <p className="mb-2 text-xs text-text-muted">第 {i + 1} 級</p>
              {level === "not_taiwan" ? (
                inner
              ) : (
                <Link href={searchHref({ origins: [level] })} className="block rounded-sm hover:[&_p:last-child]:text-text">
                  {inner}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
