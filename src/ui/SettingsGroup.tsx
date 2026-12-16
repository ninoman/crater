import type { ReactNode } from 'react';

/** A titled group of settings, set apart from the next by a divider. A fieldset, so the title names its controls. */
export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="dh-settings-group">
      <legend className="dh-settings-group__title">{title}</legend>
      <div className="dh-settings-group__body">{children}</div>
    </fieldset>
  );
}
