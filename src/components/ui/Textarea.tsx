import type { ComponentProps, ReactNode } from "react";
import { cx } from "./cx";
import { Field, controlClass, fieldIds } from "./Field";

type Props = ComponentProps<"textarea"> & {
  name: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
};

export function Textarea({ id, name, label, hint, error, required, className, rows = 5, ...rest }: Props) {
  const fid = id ?? `f-${name}`;
  return (
    <Field id={fid} label={label} hint={hint} error={error} required={required} className={className}>
      <textarea
        id={fid}
        name={name}
        rows={rows}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={fieldIds(fid, hint, error)}
        className={cx(controlClass, "py-2")}
        {...rest}
      />
    </Field>
  );
}
