import type { ComponentProps, ReactNode } from "react";
import { cx } from "./cx";
import { Field, controlClass, fieldIds } from "./Field";

type Props = ComponentProps<"input"> & {
  name: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  hideLabel?: boolean;
};

export function Input({ id, name, label, hint, error, hideLabel, required, className, ...rest }: Props) {
  const fid = id ?? `f-${name}`;
  return (
    <Field id={fid} label={label} hint={hint} error={error} required={required} hideLabel={hideLabel} className={className}>
      <input
        id={fid}
        name={name}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={fieldIds(fid, hint, error)}
        className={cx(controlClass, "min-h-11")}
        {...rest}
      />
    </Field>
  );
}
