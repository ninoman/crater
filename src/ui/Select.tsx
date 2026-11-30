import { useId } from 'react';

export interface SelectOption<Value extends string> {
  value: Value;
  label: string;
  /** Options sharing a group are listed under its name, in the order groups first appear. */
  group?: string;
}

export interface SelectProps<Value extends string> {
  /** Shown before the menu, and names it for screen readers. */
  label: string;
  options: readonly SelectOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
}

/** A labelled menu of a few choices, e.g. which For you picks to export. A native select, so it just works. */
export function Select<Value extends string>({
  label,
  options,
  value,
  onChange,
}: SelectProps<Value>) {
  const id = useId();
  return (
    <span className="dh-select">
      <label className="dh-select__label" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className="dh-select__control"
        value={value}
        onChange={(event) => onChange(event.target.value as Value)}
      >
        {groupsOf(options).map(([group, grouped]) =>
          group === undefined ? (
            grouped.map(optionOf)
          ) : (
            <optgroup key={group} label={group}>
              {grouped.map(optionOf)}
            </optgroup>
          ),
        )}
      </select>
    </span>
  );
}

function optionOf<Value extends string>(option: SelectOption<Value>) {
  return (
    <option key={option.value} value={option.value}>
      {option.label}
    </option>
  );
}

function groupsOf<Value extends string>(
  options: readonly SelectOption<Value>[],
): [string | undefined, SelectOption<Value>[]][] {
  const groups = new Map<string | undefined, SelectOption<Value>[]>();
  for (const option of options) {
    const list = groups.get(option.group) ?? [];
    list.push(option);
    groups.set(option.group, list);
  }
  return [...groups];
}
