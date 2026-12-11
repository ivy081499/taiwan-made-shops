import { ORIGIN_LEVELS, type OriginLevel } from "@/lib/types";

const STYLES: Record<OriginLevel, string> = {
  made_in_taiwan: "bg-red-50 text-red-800 ring-red-200",
  processed_in_taiwan: "bg-amber-50 text-amber-800 ring-amber-200",
  taiwan_brand: "bg-stone-100 text-stone-700 ring-stone-300",
  not_taiwan: "bg-stone-50 text-stone-500 ring-stone-200",
};

export function OriginBadge({ level }: { level: OriginLevel }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${STYLES[level]}`}>
      {ORIGIN_LEVELS[level]}
    </span>
  );
}
