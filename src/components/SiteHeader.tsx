import Link from "next/link";
import { SITE_NAME } from "@/lib/site";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface">
      <div className="mx-auto flex max-w-content items-center justify-between gap-4 px-4 py-2">
        <Link href="/" className="inline-flex min-h-11 items-center text-lg font-bold text-text">
          {SITE_NAME}
        </Link>
        <nav aria-label="主選單" className="flex gap-1 text-sm">
          <Link href="/search" className="inline-flex min-h-11 items-center rounded-md px-3 text-text-muted hover:bg-surface-muted hover:text-text">
            找店家
          </Link>
          <Link href="/about" className="inline-flex min-h-11 items-center rounded-md px-3 text-text-muted hover:bg-surface-muted hover:text-text">
            關於
          </Link>
        </nav>
      </div>
    </header>
  );
}
