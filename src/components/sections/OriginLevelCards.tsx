import Link from "next/link";
import { cardClass } from "@/components/ui/Card";
import { OriginBadge } from "@/components/ui/OriginBadge";
import { cx } from "@/components/ui/cx";
import type { OriginLevel } from "@/lib/types";
import { searchHref } from "./search-url";

export type OriginLevelCardsProps = {
  title: string;
  items: readonly { level: OriginLevel; body: string }[];
  moreLabel: string;
};

// 產地等級四張小卡；前三張點了 → /search?origin=，「非台灣製造」只有說明
export function OriginLevelCards({ title, items, moreLabel }: OriginLevelCardsProps) {
  return (
    <section aria-labelledby="home-origin">
      <h2 id="home-origin" className="mb-3 text-xl font-semibold">
        {title}
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.map(({ level, body }) => {
          const inner = (
            <>
              <OriginBadge level={level} />
              <p className="mt-2 text-sm text-text-muted">{body}</p>
            </>
          );
          return (
            <li key={level}>
              {level === "not_taiwan" ? (
                <div className={cx(cardClass, "h-full")}>{inner}</div>
              ) : (
                <Link
                  href={searchHref({ origins: [level] })}
                  className={cx(cardClass, "block h-full transition-colors hover:border-border-strong")}
                >
                  {inner}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      <Link
        href="/about#origin"
        className="mt-3 inline-flex min-h-11 items-center text-sm text-primary-strong underline-offset-4 hover:underline"
      >
        {moreLabel}
      </Link>
    </section>
  );
}
