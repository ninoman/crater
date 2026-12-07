import type { SlideVideoStatus } from '../hooks/useSlideVideo';
import { Button, Toast } from '../ui';

/** Where a slide's video export stands (D46); nothing while idle. */
export function VideoToast({
  status,
  onCancel,
  onDismiss,
  onRetry,
}: {
  status: SlideVideoStatus;
  onCancel: () => void;
  onDismiss: () => void;
  /** A click, so the permission can be asked again. */
  onRetry: () => void;
}) {
  switch (status.state) {
    case 'idle':
      return null;
    case 'preparing':
    case 'rendering':
      return (
        <Toast busy>
          {status.state === 'preparing'
            ? 'Getting the music…'
            : `Making the video… ${Math.floor((status.frame / status.frames) * 100)} %`}
          <Button variant="link" onClick={onCancel}>
            Cancel
          </Button>
        </Toast>
      );
    case 'no-sound':
      return (
        <Toast>
          The video needs access to Bandcamp's audio to include the music.
          <Button variant="link" onClick={onRetry}>
            Ask again
          </Button>
          <Button variant="link" onClick={onDismiss}>
            Close
          </Button>
        </Toast>
      );
    case 'error':
      return (
        <Toast>
          Couldn't save the video: {status.error}
          <Button variant="link" onClick={onDismiss}>
            Close
          </Button>
        </Toast>
      );
  }
}
