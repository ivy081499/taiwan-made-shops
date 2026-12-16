import Link from "next/link";
import { buttonClass } from "@/components/ui/Button";

type Action = { href: string; label: string };

// 表單送出完成的卡片（評論、檢舉共用，長相一致）：標題＋說明＋主要按鈕（回到店家）＋次要按鈕
export function SubmitDone({ title, note, primary, secondary }: { title: string; note?: string; primary?: Action | null; secondary: Action }) {
  return (
    <div role="status" className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-card">
      <p className="font-heading text-xl font-bold">{title}</p>
      {note && <p className="text-text-muted">{note}</p>}
      <div className="flex flex-wrap gap-3">
        {primary && (
          <Link href={primary.href} className={buttonClass("primary")}>
            {primary.label}
          </Link>
        )}
        <a href={secondary.href} className={buttonClass("secondary")}>
          {secondary.label}
        </a>
      </div>
    </div>
  );
}
