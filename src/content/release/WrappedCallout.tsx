import { useOpenWrapped } from '../../hooks/useOpenWrapped';
import type { WrappedCalloutView } from '../../hooks/useWrappedCallout';
import { Notice } from '../../ui';

/**
 * The release sidebar's one-line invitation to Crater Wrapped, open or collapsed: a few times a
 * season, gone once the story is opened (decisions §44, the §30 pattern).
 */
export function WrappedCallout({
  callout: { year, visible, notNow },
  docked,
}: {
  callout: WrappedCalloutView;
  /** Inside the open panel rather than floating by the collapsed tab. */
  docked: boolean;
}) {
  const { status, open } = useOpenWrapped();
  if (!visible || year === null) return null;
  return (
    <div className={docked ? 'dh-sidebar__callout' : 'dh-sidebar__nudge'}>
      <Notice
        tone={status === 'error' ? 'error' : 'info'}
        title={`Your ${year} on Bandcamp is ready.`}
        actions={[
          { label: 'Play', onClick: open, primary: true, disabled: status === 'opening' },
          { label: 'Not now', onClick: notNow },
        ]}
      >
        {status === 'error' ? 'Couldn’t open Wrapped. Try again.' : 'Crater Wrapped'}
      </Notice>
    </div>
  );
}
