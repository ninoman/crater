# D67. Long Dig deeper lists render only the rows in view

Decided 2026-12-17, settled the same day after trying it on Ninja Tune's Label tab. Code: `ui/VirtualRowList.tsx`.

The maintainer: "for the dig deeper page list it feels we need to have virtualized list as in big labels it starts to lag"; after trying it: "Settled".

- **The lag was the row count.** Same page and data, 619 rows against 20: opening the tab 618 → 46 ms, re-sorting 552 → 33 ms, 2 s → 0 of long tasks in 12 s of playback.
- **Also bought, Artist, Label and Stack use `VirtualRowList`** (`@tanstack/react-virtual`, rows measured as they render, scrolling in the `Panel` body). Lists under 60 rows render whole.
- **Always rendered:** the playing row (and it's scrolled to when it changes), the last focused row (focus, its menu, its tag picker), and the first and last rows (Tab into the list).
- **Accepted:** in a long list, find-in-page only finds the rendered rows.
