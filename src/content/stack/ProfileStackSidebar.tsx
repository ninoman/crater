import { useScannerNotices } from '../../hooks/useScannerNotices';
import { isBoolean, PROFILE_SIDEBAR_KEY, useSharedValue } from '../../hooks/useSharedValue';
import { useStackReady } from '../../hooks/useStackReady';
import { type Stacks, useStacks } from '../../hooks/useStacks';
import { Button, Panel } from '../../ui';
import { StackReadyNudge } from './StackReadyNudge';
import { StackTab } from './StackTab';

const SCANNER_POLL_MS = 5000;

/**
 * The sidebar on your own profile: the Stack tab only, collapsed by default, with an open state
 * of its own so collapsing it here leaves release pages alone. Fixed to the right edge, it
 * overlays Bandcamp's grid rather than reflowing it (decisions §33).
 */
export function ProfileStackSidebar() {
  const [open, setOpen] = useSharedValue(PROFILE_SIDEBAR_KEY, false, isBoolean);
  const stacks = useStacks();
  const stackReady = useStackReady(stacks, open ? stacks.activeId : null);
  const { ready } = stackReady;

  if (!open) {
    return (
      <div className="dh-sidebar__collapsed">
        <Button variant="primary" className="dh-sidebar__toggle" onClick={() => setOpen(true)}>
          Stack
        </Button>
        {ready && (
          <StackReadyNudge
            ready={ready}
            onOpen={() => {
              stacks.setActive(ready.stackId);
              setOpen(true);
              stackReady.done(ready.stackId);
            }}
            onDismiss={() => stackReady.done(ready.stackId)}
          />
        )}
      </div>
    );
  }
  return (
    <Panel
      className="dh-sidebar"
      title="Stack"
      subtitle={stacks.active?.name}
      actions={
        <Button variant="ghost" icon aria-label="Collapse Stack" onClick={() => setOpen(false)}>
          ×
        </Button>
      }
    >
      <OpenStackTab stacks={stacks} />
    </Panel>
  );
}

/** Mounted only while open, so a collapsed sidebar doesn't poll the scanner. */
function OpenStackTab({ stacks }: { stacks: Stacks }) {
  const notices = useScannerNotices(SCANNER_POLL_MS);
  return <StackTab stacks={stacks} release={null} visible notices={notices} />;
}
