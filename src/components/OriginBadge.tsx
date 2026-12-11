import { ORIGIN_LEVELS, type OriginLevel } from "@/lib/types";

const STYLES: Record<OriginLevel, string> = {
  full: "bg-red-50 text-red-800 ring-red-200",
  partial: "bg-amber-50 text-amber-800 ring-amber-200",
  brand_only: "bg-stone-100 text-stone-700 ring-stone-300",
};

export function OriginBadge({ level }: { level: OriginLevel }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${STYLES[level]}`}>
      {ORIGIN_LEVELS[level]}
    </span>
  );
}
