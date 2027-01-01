import { useState } from 'react';
import { usePermission } from '../hooks/usePermission';
import { isBoolean, useSharedValue } from '../hooks/useSharedValue';
import { STREAM_ACCESS } from '../shared/bandcampHosts';
import { AUTO_BPM_KEY } from '../shared/bpm';
import { Toggle } from '../ui';

/** Detects the BPM of every track played. Applies at once, and only while we have access. */
export function AutoBpmToggle() {
  const { granted, request } = usePermission(STREAM_ACCESS);
  const [on, setOn] = useSharedValue(AUTO_BPM_KEY, false, isBoolean);
  const [refused, setRefused] = useState(false);

  const turnOn = async () => {
    const answer = request();
    // Saved before the answer: the browser's question may close the popup.
    setOn(true);
    const allowed = await answer;
    setRefused(!allowed);
    if (!allowed) setOn(false);
  };

  return (
    <Toggle
      label="Detect the BPM of every track you play"
      description={
        refused
          ? 'Needs access to Bandcamp’s music server. Turn it on to be asked again.'
          : 'Downloads short parts of each track, about half a megabyte. Off, press BPM? on the player.'
      }
      checked={on && granted === true}
      onChange={(checked) => (checked ? void turnOn() : setOn(false))}
    />
  );
}
