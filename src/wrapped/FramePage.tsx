import type { ReactNode } from 'react';

/**
 * The page with the story's 9:16 frame centred on it. Start and the loading and error screens use
 * it too, so pressing Start doesn't jump from a full window into the frame.
 */
export const FramePage = ({ children }: { children: ReactNode }) => (
  <main className="wr-page">
    <div className="wr-frame">{children}</div>
  </main>
);
