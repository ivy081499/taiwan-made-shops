import Link from "next/link";
import { EmptyState } from "@/components/ui/EmptyState";

export type ReviewsComingProps = { title: string; body: string };

// 評論區（階段 1）：先顯示「評論功能即將開放」
export function ReviewsComing({ title, body }: ReviewsComingProps) {
  return (
    <section aria-label="評論">
      <EmptyState title={title} description={body} />
    </section>
  );
}

export type ReportLinkProps = { shopSlug: string };

// 底部小字「資料有誤？檢舉或更正」→ /report?shop=slug
export function ReportLink({ shopSlug }: ReportLinkProps) {
  return (
    <p className="text-sm text-text-muted">
      資料有誤？
      <Link
        href={`/report?shop=${encodeURIComponent(shopSlug)}`}
        className="inline-flex min-h-11 items-center text-primary-strong underline underline-offset-4"
      >
        檢舉或更正
      </Link>
    </p>
  );
}
