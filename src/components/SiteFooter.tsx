import Link from "next/link";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import { FeedbackLink } from "./FeedbackLink";

const LINKS = [
  { href: "/about", label: "關於我們" },
  { href: "/about#origin", label: "產地等級怎麼判斷" },
  { href: "/terms", label: "服務條款" },
  { href: "/privacy", label: "隱私權政策" },
  { href: "/report", label: "檢舉與更正" },
] as const;

const linkClass = "inline-flex min-h-11 items-center text-text-muted underline-offset-4 hover:text-text hover:underline";

export function SiteFooter() {
  const email = process.env.ADMIN_CONTACT_EMAIL?.trim();
  const mailOk = email && /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email);
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto max-w-content px-4 py-8 text-sm text-text-muted">
        <p className="font-medium text-text">{SITE_NAME}</p>
        <p className="mt-1">{SITE_TAGLINE}</p>
        <nav aria-label="頁尾連結" className="mt-4">
          <ul className="grid grid-cols-2 gap-x-4 sm:flex sm:flex-wrap sm:gap-x-6">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={linkClass}>
                  {l.label}
                </Link>
              </li>
            ))}
            <li>
              <FeedbackLink className={linkClass} />
            </li>
            {mailOk && (
              <li>
                <a href={`mailto:${email}`} className={linkClass}>
                  聯絡我們
                </a>
              </li>
            )}
          </ul>
        </nav>
        <p className="mt-4">
          © {new Date().getFullYear()} {SITE_NAME}
        </p>
      </div>
    </footer>
  );
}
