import { cx } from "./cx";

function Star({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 20 20" className="size-5" aria-hidden="true">
      <path
        d="M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.6L10 14.7l-5.1 2.7 1-5.6-4.1-4 5.7-.8z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// 顯示用：星等加文字版（「品質 4 分，滿分 5 分」）
export function StarRating({ label, value, className }: { label: string; value: number; className?: string }) {
  const rounded = Math.round(value);
  return (
    <span
      role="img"
      aria-label={`${label} ${value} 星，滿分 5 星`}
      className={cx("inline-flex items-center gap-0.5 text-star", className)}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} filled={n <= rounded} />
      ))}
      <span className="ml-1 text-sm text-text" aria-hidden="true">
        {value}
      </span>
    </span>
  );
}

// 輸入用：一組 radio，不需要 JavaScript 也能用
export function StarRatingInput({
  name,
  label,
  defaultValue,
  disabled,
}: {
  name: string;
  label: string;
  defaultValue?: number;
  disabled?: boolean;
}) {
  return (
    <fieldset className="flex flex-col gap-1.5" disabled={disabled}>
      <legend className="text-sm font-medium text-text">{label}</legend>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <label
            key={n}
            className="inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md border border-border-strong bg-surface text-text hover:bg-surface-muted has-checked:border-primary-strong has-checked:bg-primary-strong has-checked:text-primary-contrast has-focus-visible:outline-2 has-focus-visible:outline-primary has-disabled:cursor-not-allowed has-disabled:opacity-50"
          >
            <input type="radio" name={name} value={n} defaultChecked={defaultValue === n} className="sr-only" />
            <span>
              {n}
              <span className="sr-only"> 分</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
