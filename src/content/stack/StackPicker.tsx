import { useState } from 'react';
import type { StackSummary } from '../../shared/stacks';
import {
  Button,
  ConfirmDialog,
  Menu,
  MoreIcon,
  Select,
  type SelectOption,
  TextField,
} from '../../ui';
import { readStatusText } from './stackText';

/** The Select's value when no stack is active. */
const NONE = 'none';

export interface StackPickerProps {
  stacks: readonly StackSummary[];
  activeId: number | null;
  /** With tags off (§31), tag stacks are left out. */
  tagging: boolean;
  onPick: (stackId: number | null) => void;
  onNew: () => void;
  onRename: (stackId: number, name: string) => void;
  onDelete: (stackId: number) => void;
  onDuplicate: (stackId: number) => void;
}

/** Which stack the tab shows: yours newest first, then tag stacks; New stack; rename and delete. */
export function StackPicker({
  stacks,
  activeId,
  tagging,
  onPick,
  onNew,
  onRename,
  onDelete,
  onDuplicate,
}: StackPickerProps) {
  const [renaming, setRenaming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const listed = stacks.filter((stack) => tagging || stack.kind === 'own');
  const active = listed.find((stack) => stack.id === activeId) ?? null;
  const options: SelectOption<string>[] = [
    ...(active ? [] : [{ value: NONE, label: 'No stack' }]),
    ...listed.map((stack) => ({
      value: String(stack.id),
      label: `${stack.name} · ${readStatusText(stack.status)}`,
      group: stack.kind === 'own' ? 'Your stacks' : 'From tags',
    })),
  ];

  if (active && renaming !== null) {
    return (
      <form
        className="dh-stack-picker"
        onSubmit={(event) => {
          event.preventDefault();
          if (renaming.trim()) onRename(active.id, renaming.trim());
          setRenaming(null);
        }}
      >
        <TextField label="Stack name" value={renaming} onChange={setRenaming} autoFocus />
        <Button type="submit" variant="primary">
          Save
        </Button>
        <Button onClick={() => setRenaming(null)}>Cancel</Button>
      </form>
    );
  }

  return (
    <div className="dh-stack-picker">
      {listed.length > 0 && (
        <Select
          label="Stack"
          options={options}
          value={active ? String(active.id) : NONE}
          onChange={(value) => onPick(value === NONE ? null : Number(value))}
        />
      )}
      <Button onClick={onNew}>New stack</Button>
      {active && (
        <>
          <Menu
            hint="Stack options"
            items={[
              { label: 'Duplicate', onSelect: () => onDuplicate(active.id) },
              // A tag stack's name and life come from its tag.
              ...(active.kind === 'own'
                ? [
                    { label: 'Rename', onSelect: () => setRenaming(active.name) },
                    { label: 'Delete', onSelect: () => setDeleting(true) },
                  ]
                : []),
            ]}
            trigger={
              <Button variant="ghost" icon aria-label={`Options for ${active.name}`}>
                <MoreIcon />
              </Button>
            }
          />
          <ConfirmDialog
            open={deleting}
            onOpenChange={setDeleting}
            title={`Delete ${active.name}?`}
            description="Its releases stay in your collection and lists. This can’t be undone."
            confirmLabel="Delete stack"
            onConfirm={() => {
              setDeleting(false);
              onDelete(active.id);
            }}
          />
        </>
      )}
    </div>
  );
}
