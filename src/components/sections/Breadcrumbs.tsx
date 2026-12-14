import Link from "next/link";

export type BreadcrumbsProps = { items: { label: string; href?: string }[] };

// 麵包屑：首頁 › 找店家 › 店名（最後一項是目前頁面）
export function Breadcrumbs({ items }: BreadcrumbsProps) {
  return (
    <nav aria-label="麵包屑">
      <ol className="flex flex-wrap items-center gap-1 text-sm text-text-muted">
        {items.map((it, i) => (
          <li key={`${i}-${it.label}`} className="flex items-center gap-1">
            {i > 0 && <span aria-hidden="true">›</span>}
            {it.href ? (
              <Link href={it.href} className="inline-flex min-h-11 items-center text-primary-strong underline-offset-4 hover:underline">
                {it.label}
              </Link>
            ) : (
              <span aria-current="page" className="text-text">
                {it.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
