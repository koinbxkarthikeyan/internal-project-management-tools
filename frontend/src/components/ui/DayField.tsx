"use client";

import { Field, controlClass } from "./FormControls";
import { DisabledTip } from "./DisabledTip";
import DateInput from "./DateInput";

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  disabledReason?: string;
  min?: string;
  max?: string;
  /** Days that can't be picked (leave); weekends and days outside min / max never can. */
  blocked?: ReadonlySet<string>;
};

/** One work day, picked from the calendar: weekends, leave and out-of-range days are greyed out (a browser date box cannot do that). */
export default function DayField({ label, value, onChange, required, disabled, disabledReason, min, max, blocked }: Props) {
  return (
    <Field label={label} required={required}>
      <DisabledTip reason={disabled && disabledReason}>
        <DateInput value={value} onChange={onChange} min={min} max={max} blocked={blocked} weekends={false} disabled={disabled} className={`${controlClass} h-10`} />
      </DisabledTip>
    </Field>
  );
}
