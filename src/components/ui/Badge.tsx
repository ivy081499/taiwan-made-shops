import type { ComponentProps } from "react";
import { cx } from "./cx";

type Tone = "neutral" | "primary" | "success" | "warning" | "danger";

const tones: Record<Tone, string> = {
  neutral: "border-border bg-surface-muted text-text",
  primary: "border-primary bg-primary-surface text-primary-strong",
  success: "border-success bg-success-surface text-success",
  warning: "border-warning bg-warning-surface text-warning",
  danger: "border-danger bg-danger-surface text-danger",
};

export function Badge({ tone = "neutral", className, ...rest }: ComponentProps<"span"> & { tone?: Tone }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-[3px] border px-2 py-0.5 text-xs font-medium tracking-wide whitespace-nowrap",
        tones[tone],
        className,
      )}
      {...rest}
    />
  );
}
