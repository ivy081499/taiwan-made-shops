import { Badge } from "@/components/ui/Badge";
import { COPY } from "@/lib/copy";
import { LINK_KINDS, type ShopLink } from "@/lib/types";
import { EXTERNAL_REL, safeExternalHref } from "@/lib/validation/url";

export type ShopLinksProps = { links: ShopLink[] };

// 社群與商店連結：另開分頁；路人提供的旁邊標「未確認」；網址不合格的不顯示
export function ShopLinks({ links }: ShopLinksProps) {
  const items = links
    .map((l) => ({ ...l, href: safeExternalHref(l.url) }))
    .filter((l): l is ShopLink & { href: string } => l.href !== null);
  if (!items.length) return null;
  return (
    <section aria-labelledby="shop-links" className="flex flex-col gap-2">
      <h2 id="shop-links" className="text-lg font-semibold">
        {COPY.shop.linksTitle}
      </h2>
      <ul className="flex flex-col">
        {items.map((l) => (
          <li key={l.id} className="flex flex-wrap items-center gap-2">
            <a
              href={l.href}
              target="_blank"
              rel={EXTERNAL_REL}
              className="inline-flex min-h-11 items-center text-primary-strong underline underline-offset-4"
            >
              {l.label || LINK_KINDS[l.kind]}
              <span className="sr-only">（{LINK_KINDS[l.kind]}，另開分頁）</span>
            </a>
            {l.source === "suggested" && <Badge>{COPY.shop.linkUnconfirmed}</Badge>}
          </li>
        ))}
      </ul>
    </section>
  );
}
