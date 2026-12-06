import { useEffect, useState } from 'react';
import { sendMessage } from '../shared/messages';

/** Profile picture URLs by band id, filled in once the worker answers; empty until then. */
export function useBandImages(bandIds: readonly number[]): ReadonlyMap<number, string> {
  const [images, setImages] = useState<ReadonlyMap<number, string>>(new Map());
  const key = bandIds.join(',');
  useEffect(() => {
    if (key === '') return;
    let stale = false;
    sendMessage('getBandImages', { bandIds: key.split(',').map(Number) }).then(
      (answers) => {
        if (stale) return;
        setImages(new Map(answers.flatMap(({ bandId, url }) => (url ? [[bandId, url]] : []))));
      },
      (error: unknown) => console.warn('crater: no band pictures', error),
    );
    return () => {
      stale = true;
    };
  }, [key]);
  return images;
}
