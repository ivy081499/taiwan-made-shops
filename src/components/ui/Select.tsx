import type { ComponentProps, ReactNode } from "react";
import { cx } from "./cx";
import { Field, controlClass, fieldIds } from "./Field";

type Props = ComponentProps<"select"> & {
  name: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  hideLabel?: boolean;
  options: ReadonlyArray<{ value: string; label: string }>;
  placeholder?: string;
};

export function Select({
  id,
  name,
  label,
  hint,
  error,
  hideLabel,
  required,
  options,
  placeholder,
  className,
  ...rest
}: Props) {
  const fid = id ?? `f-${name}`;
  return (
    <Field id={fid} label={label} hint={hint} error={error} required={required} hideLabel={hideLabel} className={className}>
      <select
        id={fid}
        name={name}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={fieldIds(fid, hint, error)}
        className={cx(controlClass, "min-h-11")}
        {...rest}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}
