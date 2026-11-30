import { useId } from 'react';

export interface TextAreaProps {
  /** Names it for screen readers; shown only as the placeholder. */
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Shows "n / max" under it, and an error past it. Typing on isn't blocked, as on Bandcamp. */
  max?: number;
  autoFocus?: boolean;
}

/** A few lines of free text, e.g. your note on a release. */
export function TextArea({ label, value, onChange, placeholder, max, autoFocus }: TextAreaProps) {
  const countId = useId();
  const over = max !== undefined && value.length > max;
  return (
    <span className="dh-textarea">
      <textarea
        className="dh-textarea__control"
        aria-label={label}
        value={value}
        placeholder={placeholder ?? label}
        rows={4}
        aria-invalid={over || undefined}
        aria-describedby={max === undefined ? undefined : countId}
        // biome-ignore lint/a11y/noAutofocus: opened on purpose by the user's own click
        autoFocus={autoFocus}
        onChange={(event) => onChange(event.target.value)}
      />
      {max !== undefined && (
        <span id={countId} className="dh-textarea__count" data-over={over || undefined}>
          {over
            ? `Must be ${max} characters or less (${value.length})`
            : `${value.length} / ${max}`}
        </span>
      )}
    </span>
  );
}
