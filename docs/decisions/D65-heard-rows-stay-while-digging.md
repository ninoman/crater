# D65. Heard rows stay while you dig


Decided 2026-12-16. Extends D22's 2026-11-03 "held row" rule. Code: `keepHeard` in `hooks/keptOrder.ts`, and the lists' data hooks.

The maintainer: "when `hide heard` is selected and user is in active digging session we shouldn't hide the releases after marking them as `heard` to not cause jumps and scrolls". Asked how, they picked: "Yes, keep them till reload".

- **A release marked heard while its row is on screen stays in place**, dimmed with the heard badge, until you reload the page, reopen the list or press *Re-sort*. Before, only the playing release was held, and it dropped out as soon as the next one played.
- Applies to every list with *Hide heard*: Also bought, For you, Crate mates' Lately, stacks and New from your follows. The Artist and Label tabs have no *Hide heard*.
- **The worker still filters** (D22). The list's hook puts back the rows that were on screen as heard and are missing from the new answer. Releases heard before the list loaded stay hidden, and switching *Hide heard* on still drops the heard rows.
- **A hide still removes the row at once**, as does *Not for this stack*.
- The mark itself is the trigger: playing a row past the threshold, or pressing its heard button. No separate "has scrolled" state is needed, since before a mark there's nothing to keep.
