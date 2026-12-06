import { useEffect, useRef, useState } from 'react';
import { shouldShowCallout } from '../shared/wrappedEntry';
import { updateWrappedPromo } from '../shared/wrappedStore';
import { useWrappedEntry } from './useWrappedEntry';

export interface WrappedCalloutView {
  year: number | null;
  visible: boolean;
  notNow: () => void;
}

/**
 * Whether this page shows the release sidebar's Wrapped callout. Decided once per page and
 * counted as one of its few shows, so the count it adds doesn't hide it again mid-visit.
 */
export function useWrappedCallout(): WrappedCalloutView {
  const entry = useWrappedEntry();
  const [decided, setDecided] = useState<boolean | null>(null);
  const [notNowClicked, setNotNowClicked] = useState(false);
  const now = useRef(Date.now());

  useEffect(() => {
    if (decided !== null || entry.state === 'loading') return;
    const show = entry.state === 'on' && shouldShowCallout(entry.promo, now.current);
    setDecided(show);
    if (show) void updateWrappedPromo((p) => ({ ...p, calloutShows: p.calloutShows + 1 }));
  }, [entry, decided]);

  const year = entry.state === 'on' ? entry.season.year : null;
  // Opening the story from anywhere ends the callout at once.
  const viewed = entry.state === 'on' && entry.promo.viewedAt !== null;
  return {
    year,
    visible: decided === true && !notNowClicked && !viewed && year !== null,
    notNow: () => {
      setNotNowClicked(true);
      void updateWrappedPromo((p) => ({ ...p, calloutNotNowAt: Date.now() }));
    },
  };
}
