import type { ComponentProps, ReactNode } from "react";
import { cx } from "./cx";

type Props = Omit<ComponentProps<"input">, "type"> & { label: ReactNode };

// 整個 label 都可點，點擊區至少 44px 高
export function Checkbox({ label, className, disabled, ...rest }: Props) {
  return (
    <label
      className={cx(
        "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-1 text-base text-text hover:bg-surface-muted",
        disabled && "cursor-not-allowed opacity-50",
        className,
      )}
    >
      <input type="checkbox" disabled={disabled} className="size-5 accent-primary" {...rest} />
      <span>{label}</span>
    </label>
  );
}
