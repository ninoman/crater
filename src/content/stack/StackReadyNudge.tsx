import type { StackReady } from '../../hooks/useStackReady';
import { Notice } from '../../ui';

export interface StackReadyNudgeProps {
  ready: StackReady;
  onOpen: () => void;
  onDismiss: () => void;
}

/** The collapsed sidebar's word that a stack has finished reading (decisions §33, like §30). */
export function StackReadyNudge({ ready, onOpen, onDismiss }: StackReadyNudgeProps) {
  return (
    <div className="dh-sidebar__nudge">
      <Notice
        tone="info"
        title={`${ready.name} is ready · ${ready.picks} ${ready.picks === 1 ? 'pick' : 'picks'}`}
        actions={[
          { label: 'Open', onClick: onOpen, primary: true },
          { label: 'Not now', onClick: onDismiss },
        ]}
      >
        Its buyers have all been read.
      </Notice>
    </div>
  );
}
