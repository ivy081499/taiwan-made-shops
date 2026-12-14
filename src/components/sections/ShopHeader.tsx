import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { OriginBadge } from "@/components/ui/OriginBadge";
import { COPY } from "@/lib/copy";
import { ORIGIN_LEVELS, ORIGIN_VERIFICATIONS, SHOP_ROLES, type OriginLevel, type Shop } from "@/lib/types";
import { searchHref } from "./search-url";

export type ShopHeaderProps = {
  shop: Pick<Shop, "name" | "origin_levels" | "origin_verification" | "confirmed_via" | "roles" | "categories">;
  categoryNames: Map<string, string>;
};

const LEVEL_ORDER = Object.keys(ORIGIN_LEVELS) as OriginLevel[];

const CONFIRMED_BY: Record<NonNullable<Shop["confirmed_via"]>, string> = {
  admin: "管理員查證過這家店的基本資料。",
  claim: "店家已認領並通過審核。",
  gov_data: "對得上政府 MIT 微笑標章資料。",
};

// 標題區：店名、產地等級標章（固定順序）、可信度、確認狀態（點了看是誰確認的）、製造商、類別
export function ShopHeader({ shop, categoryNames }: ShopHeaderProps) {
  const levels = [...shop.origin_levels].sort((a, b) => LEVEL_ORDER.indexOf(a) - LEVEL_ORDER.indexOf(b));
  return (
    <header className="flex flex-col gap-3">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{shop.name}</h1>
      <div className="flex flex-wrap items-center gap-1.5">
        {levels.map((o) => (
          <Link key={o} href="/about#origin" aria-label={`${ORIGIN_LEVELS[o]}：看產地等級說明`} className="inline-flex rounded-sm">
            <OriginBadge level={o} />
          </Link>
        ))}
        <Badge tone={shop.origin_verification === "official" ? "success" : "neutral"}>
          {ORIGIN_VERIFICATIONS[shop.origin_verification]}
        </Badge>
        {shop.roles.includes("maker") && <Badge tone="primary">{SHOP_ROLES.maker}</Badge>}
      </div>
      <details className="text-sm">
        <summary className="inline-flex min-h-11 cursor-pointer items-center">
          <Badge tone={shop.confirmed_via ? "primary" : "neutral"}>
            {shop.confirmed_via ? COPY.shop.confirmed : COPY.shop.unconfirmed}
          </Badge>
        </summary>
        <p className="mt-1 text-text-muted">
          {shop.confirmed_via
            ? CONFIRMED_BY[shop.confirmed_via]
            : "這家店的基本資料還沒有管理員查證，也還沒有店家認領。"}
        </p>
      </details>
      {shop.categories.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="類別">
          {shop.categories.map((c) => (
            <li key={c}>
              <Link
                href={searchHref({ categories: [c] })}
                className="inline-flex min-h-11 items-center rounded-md border border-border bg-surface px-3 text-sm text-text hover:bg-surface-muted"
              >
                #{categoryNames.get(c) ?? c}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </header>
  );
}
