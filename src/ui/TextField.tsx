import { useId } from 'react';

export interface TextFieldProps {
  /** Names the field for screen readers; shown only to them. */
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoFocus?: boolean;
}

/** A one-line text input, e.g. a stack's new name. */
export function TextField({ label, value, onChange, autoFocus }: TextFieldProps) {
  const id = useId();
  return (
    <span className="dh-text-field">
      <label className="dh-visually-hidden" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="dh-text-field__input"
        type="text"
        value={value}
        // biome-ignore lint/a11y/noAutofocus: shown in answer to Rename, where typing comes next.
        autoFocus={autoFocus}
        onChange={(event) => onChange(event.target.value)}
      />
    </span>
  );
}
