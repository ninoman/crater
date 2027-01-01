import { useState } from 'react';
import { usePermission } from '../hooks/usePermission';
import { STREAM_ACCESS } from '../shared/bandcampHosts';
import { AUTO_BPM_KEY } from '../shared/bpm';
import { Button } from '../ui';

/** Asks for the stream host where the player's own button can't, as in Firefox (decisions §72). */
export function StreamAccess() {
  const { request } = usePermission(STREAM_ACCESS);
  const [refused, setRefused] = useState(false);
  const allow = async () => {
    if (!(await request())) return setRefused(true);
    // This yes was for one track, not for a setting left on from an earlier refusal.
    await chrome.storage.local.set({ [AUTO_BPM_KEY]: false });
    await closeTab();
  };
  return (
    <main className="dh-stream-access">
      <h1 className="dh-stream-access__title">Let Crater detect the BPM</h1>
      <p className="dh-stream-access__text" role="status">
        {refused
          ? 'Crater can’t detect the BPM without access. Everything else keeps working.'
          : 'Crater needs to read a short part of the track from Bandcamp’s music server. Your browser will ask you to confirm.'}
      </p>
      <div className="dh-stream-access__actions">
        <Button variant="primary" onClick={() => void allow()}>
          Allow
        </Button>
        <Button variant="ghost" onClick={() => void closeTab()}>
          Not now
        </Button>
      </div>
    </main>
  );
}

/** Back to the player. */
async function closeTab(): Promise<void> {
  const tab = await chrome.tabs.getCurrent();
  if (tab?.id !== undefined) await chrome.tabs.remove(tab.id);
}
