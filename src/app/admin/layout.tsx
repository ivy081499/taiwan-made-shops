import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { SearchFormProvider } from "@/components/sections/SearchForm";
import { requireAdmin } from "@/lib/auth/admin";
import { COPY_ADMIN } from "@/lib/copy-admin";

export const metadata: Metadata = { title: { default: COPY_ADMIN.title, template: `%s｜${COPY_ADMIN.title}` }, robots: { index: false } };
export const dynamic = "force-dynamic";

// 管理後台（M10）：middleware 先擋一次，這裡再查 is_admin()；不是管理員 404
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="管理後台" className="flex flex-wrap gap-x-4 gap-y-1 border-b border-border pb-2">
        {COPY_ADMIN.nav.map((n) => (
          <Link key={n.href} href={n.href} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">
            {n.label}
          </Link>
        ))}
      </nav>
      <SearchFormProvider>{children}</SearchFormProvider>
    </div>
  );
}
