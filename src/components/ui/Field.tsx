import type { ReactNode } from "react";
import { cx } from "./cx";

// 欄位外框：label、說明、錯誤訊息（錯誤用 aria-describedby 綁到輸入框）
export function fieldIds(id: string, hint?: ReactNode, error?: ReactNode) {
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(" ");
  return describedBy || undefined;
}

export const controlClass =
  "w-full rounded-md border border-border-strong bg-surface px-3 text-base text-text placeholder:text-text-muted hover:border-text-muted disabled:cursor-not-allowed disabled:bg-surface-muted disabled:opacity-60 aria-[invalid=true]:border-danger";

export function Field({
  id,
  label,
  hint,
  error,
  required,
  hideLabel,
  children,
  className,
}: {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  hideLabel?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className={cx("text-sm font-medium text-text", hideLabel && "sr-only")}>
        {label}
        {required && <span className="ml-1 text-danger">（必填）</span>}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="text-sm text-text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
