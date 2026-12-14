import Link from "next/link";
import { COPY } from "@/lib/copy";
import { HeaderAccount } from "./HeaderAccount";
import { SITE_NAME } from "@/lib/site";

// 「建議店家」階段 2 起連到 /shops/new（spec/02-pages.md 導覽列）
const NAV = [
  { href: "/search", label: "找店家" },
  { href: "/reviews/new", label: "寫評論" },
  { href: "/about", label: "關於" },
  { href: "/shops/new", label: "建議店家" },
] as const;

const linkClass =
  "inline-flex min-h-11 items-center rounded-md px-3 text-text-muted hover:bg-surface-muted hover:text-text";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
      <div className="mx-auto flex max-w-content items-center justify-between gap-4 px-4 py-2">
        <Link href="/" className="inline-flex min-h-11 shrink-0 items-center gap-2 font-heading text-xl font-bold tracking-wide text-primary-strong">
          <span aria-hidden="true" className="inline-flex size-7 items-center justify-center rounded-[4px] bg-accent text-xs leading-none font-bold text-primary-contrast">台</span>
          {SITE_NAME}
        </Link>

        {/* 桌機：中間搜尋框，按 Enter → /search?q= */}
        <form action="/search" method="get" role="search" className="hidden max-w-md flex-1 lg:block">
          <label htmlFor="header-q" className="sr-only">
            搜尋店家或商品
          </label>
          <input
            id="header-q"
            type="search"
            name="q"
            maxLength={100}
            placeholder={COPY.search.keywordPlaceholder}
            className="min-h-11 w-full rounded-md border border-border-strong bg-bg px-4 text-base text-text placeholder:text-text-muted"
          />
        </form>

        <div className="hidden items-center gap-1 lg:flex">
          <nav aria-label="主選單" className="flex gap-1 text-sm">
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className={linkClass}>
                {n.label}
              </Link>
            ))}
          </nav>
          <HeaderAccount />
        </div>

        {/* 手機：放大鏡 → /search；選單用 <details>，不需要 JavaScript */}
        <div className="flex items-center gap-1 lg:hidden">
          <HeaderAccount />
          <Link href="/search" aria-label="前往搜尋" className="inline-flex size-11 items-center justify-center rounded-md text-text hover:bg-surface-muted">
            <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
          </Link>
          <details className="relative">
            <summary aria-label="選單" className="inline-flex size-11 cursor-pointer list-none items-center justify-center rounded-md text-text hover:bg-surface-muted [&::-webkit-details-marker]:hidden">
              <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </summary>
            <nav aria-label="手機選單" className="absolute right-0 mt-2 flex w-48 flex-col rounded-md border border-border bg-surface p-2 shadow-popover">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className={linkClass}>
                  {n.label}
                </Link>
              ))}
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
