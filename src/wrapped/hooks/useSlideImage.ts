import { type ReactNode, useCallback, useState } from 'react';
import { renderSlideImage } from '../renderSlideImage';
import { slideImageName } from '../slideImage';
import { reportWrappedError } from '../../hooks/reportWrappedError';
import { saveFile } from '../../hooks/saveFile';
import { useArtPermission } from '../../hooks/useArtPermission';

export type SlideImageStatus =
  | { state: 'idle' }
  | { state: 'saving' }
  | { state: 'error'; error: string };

/** Saves one Wrapped slide as a PNG to share (D45). Asks for the cover-art permission if never asked. */
export function useSlideImage(year: number) {
  const { askOnce } = useArtPermission();
  const [status, setStatus] = useState<SlideImageStatus>({ state: 'idle' });

  const save = useCallback(
    async (slide: ReactNode, name: string) => {
      setStatus({ state: 'saving' });
      try {
        const withArt = await askOnce();
        saveFile(slideImageName(year, name), await renderSlideImage(slide, withArt));
        setStatus({ state: 'idle' });
      } catch (error) {
        reportWrappedError('wrapped-save-image', error);
        setStatus({
          state: 'error',
          error: error instanceof Error ? error.message : String(error),
        });
      }
    },
    [askOnce, year],
  );

  return { status, save };
}
