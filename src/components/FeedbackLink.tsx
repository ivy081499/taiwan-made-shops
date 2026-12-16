"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { COPY_FEEDBACK } from "@/lib/copy-feedback";

// 頁尾「網站建議」：帶上目前頁面，建議表單記下從哪一頁來
export function FeedbackLink({ className }: { className: string }) {
  const path = usePathname();
  const href = path && path !== "/feedback" ? `/feedback?from=${encodeURIComponent(path)}` : "/feedback";
  return (
    <Link href={href} className={className}>
      {COPY_FEEDBACK.footerLink}
    </Link>
  );
}
