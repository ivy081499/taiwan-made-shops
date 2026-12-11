import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto max-w-content px-4 py-8 text-sm text-text-muted">
        <p className="font-medium text-text">{SITE_NAME}</p>
        <p className="mt-1">{SITE_TAGLINE}</p>
        <p className="mt-1">產地資訊由店家申報與使用者評論提供，購買前請自行確認。</p>
        <p className="mt-4">© {new Date().getFullYear()} {SITE_NAME}</p>
      </div>
    </footer>
  );
}
