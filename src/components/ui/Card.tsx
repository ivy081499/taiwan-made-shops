import type { ComponentProps } from "react";
import { cx } from "./cx";

export const cardClass = "rounded-lg border border-border bg-surface p-card shadow-card";

export function Card({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cx(cardClass, className)} {...rest} />;
}
