import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="border-b border-stone-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
        <Link href="/" className="text-lg font-bold tracking-wide text-stone-900">
          台灣製造<span className="text-red-700">．</span>店家
        </Link>
        <nav className="flex gap-5 text-sm text-stone-600">
          <Link href="/search" className="hover:text-stone-900">找店家</Link>
          <Link href="/about" className="hover:text-stone-900">關於</Link>
        </nav>
      </div>
    </header>
  );
}
