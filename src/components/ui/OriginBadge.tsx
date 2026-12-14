import { ORIGIN_LEVELS, type OriginLevel } from "@/lib/types";
import { cx } from "./cx";

const tones: Record<OriginLevel, string> = {
  made_in_taiwan: "border-origin-made text-origin-made",
  processed_in_taiwan: "border-origin-processed text-origin-processed",
  taiwan_brand: "border-origin-brand text-origin-brand",
  not_taiwan: "border-origin-not text-origin-not",
};

// 四類用不同圖示區分，不只靠顏色：實心圓、半圓、空心圓、斜線圓
function Icon({ level }: { level: OriginLevel }) {
  return (
    <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      {level === "made_in_taiwan" && <circle cx="8" cy="8" r="4" fill="currentColor" />}
      {level === "processed_in_taiwan" && <path d="M8 4a4 4 0 0 0 0 8z" fill="currentColor" />}
      {level === "not_taiwan" && <path d="M3.5 12.5l9-9" stroke="currentColor" strokeWidth="1.5" />}
    </svg>
  );
}

export function OriginBadge({ level, className }: { level: OriginLevel; className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-[3px] border border-l-4 bg-surface py-0.5 pr-2 pl-1.5 text-xs font-semibold tracking-wide whitespace-nowrap",
        tones[level],
        className,
      )}
    >
      <Icon level={level} />
      {ORIGIN_LEVELS[level]}
    </span>
  );
}
