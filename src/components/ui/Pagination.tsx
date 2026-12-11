import Link from "next/link";
import { buttonClass } from "./Button";

// 「上一頁」「第 2 / 5 頁」「下一頁」
export function Pagination({
  page,
  totalPages,
  hrefFor,
}: {
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
}) {
  if (totalPages <= 1) return null;
  const prev = page > 1 ? page - 1 : null;
  const next = page < totalPages ? page + 1 : null;
  const disabled = (label: string) => (
    <span aria-disabled="true" className={buttonClass("secondary", "sm")}>
      {label}
    </span>
  );
  return (
    <nav aria-label="分頁" className="flex items-center justify-center gap-3">
      {prev ? (
        <Link href={hrefFor(prev)} rel="prev" className={buttonClass("secondary", "sm")}>
          上一頁
        </Link>
      ) : (
        disabled("上一頁")
      )}
      <span className="text-sm text-text-muted" aria-current="page">
        第 {page} / {totalPages} 頁
      </span>
      {next ? (
        <Link href={hrefFor(next)} rel="next" className={buttonClass("secondary", "sm")}>
          下一頁
        </Link>
      ) : (
        disabled("下一頁")
      )}
    </nav>
  );
}
