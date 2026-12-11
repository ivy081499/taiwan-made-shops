import { cx } from "./cx";

// 星等分布：5～1 星各幾則，長條加文字（區塊直接用這個元件，不另做區塊版）
export function StarBreakdown({
  counts,
  className,
}: {
  /** counts[5] 到 counts[1]：每個星等各幾則 */
  counts: Record<1 | 2 | 3 | 4 | 5, number>;
  className?: string;
}) {
  const total = [5, 4, 3, 2, 1].reduce((sum, s) => sum + counts[s as 1 | 2 | 3 | 4 | 5], 0);
  return (
    <ul aria-label={`星等分布，共 ${total} 則`} className={cx("flex flex-col gap-1.5", className)}>
      {([5, 4, 3, 2, 1] as const).map((star) => {
        const n = counts[star];
        const pct = total ? Math.round((n / total) * 100) : 0;
        return (
          <li key={star} className="flex items-center gap-2 text-sm">
            <span className="w-10 shrink-0 text-text-muted">{star} 星</span>
            <span className="h-2 flex-1 overflow-hidden rounded-pill bg-surface-muted" aria-hidden="true">
              <span className="block h-full rounded-pill bg-star" style={{ width: `${pct}%` }} />
            </span>
            <span className="w-14 shrink-0 text-right text-text">
              {n}
              <span className="sr-only"> 則</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
