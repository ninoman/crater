# D64. Settings revision: notifications removed, Advanced cut to four

**Decided, built and settled 2026-12-16** (relayed by the coordinator from the maintainer, on the settings proposal page; "Settled"). Area: UI. Reverses the notification half of [D23](D23-new-from-your-follows-and-notifications.md); the *New from your follows* tab stays.

The maintainer (2026-12-16), asking for the revision: "revise our settings because it's messy and complicated even for me. I think we need to make sure that it's understandable for the users, put the important, let's say, experience stuff at the top and more technical stuff at the bottom."

On the proposal: "lets remove `Notify me about new releases` feature entirely" and "the advance settings are super advanced, even I won't touch them, how can we simplify (remove some of them)". On the revised proposal: "Build v2, keep a daily-limit number". On how it looks: "headings are not really distinguished and sections too".

## What goes

- The `followNotifications` setting and its toggle. A stored value is ignored on read (`sanitizeSettings` keeps only known keys).
- The notification code: `background/follows/notify.ts`, `notification.ts`, `notificationPicks` in `scoring/followsDigest.ts`, and the `lastNotifiedAt` field of the follows state. Its stored key is left in place and never read.
- The optional `notifications` permission in the manifest, which nothing else uses, and its row in `docs/store-listing.md`.
- Mentions of notifications in the mute tooltip and comments.

## The panel

- Order (`popup/settingsSections.ts`): *Listening* (start track, skip into each track, heard after), *On Bandcamp pages* (badges, tags, tag prompt), *Your recommendations* (follows boost, compilations, one-label limit, deep cuts), *Finding fans* (Background speed, who else bought your music). Then *Advanced*, closed: requests per day, purchases read per fan, crate mates behind your picks, keep up with Lately crate mates.
- Each group is a `SettingsGroup` from `src/ui/`: a fieldset with a small muted uppercase title and a divider, like the Status and Data tabs' sections.
- *Background speed* (Normal / Fast) sets only the pace; the daily limit is its own number.
- Seven settings left the panel and became constants: purchases per request (100) and fans per release (500) in `background/scanner/readLimits.ts`; smallest and largest collection (10, 20,000), Lately fade (6 months) and Lately fewest buys (5) in `background/recommend/crateMateLimits.ts`; the Lately re-check interval (7 days) in `latelyRescan.ts`. Anyone who had changed one is back on the default.
- Stored keys of removed settings are ignored on read and dropped on the next save. Every other key and value is unchanged.
