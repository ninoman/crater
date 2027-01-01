# D72. A track's BPM in our players

Asked 2027-01-01 by the maintainer; settled the same day ("Settled, merge both"). Goes with the tempo control ([D71](D71-tempo-control.md)), which works without it.

## What the maintainer said

> "We should detect the BPM and show adjusted BPM as well."

> "we can have some button in the tempo controls, like detect BPM […]. On click, they will accept the permission and we will analyze the BPM."

> "we can have a setting to automatically analyze the BPM of playing track […]. When user clicks turn on, we can ask for the permission, and after it, whenever a track plays in the players, we will analyze its BPM in the background. But we need to make sure if the user skips the tracks fastly, we just ignore it and drop the analyze and start a new one for the new track."

> "bpm eats a lot of space, it can be smaller, we dont need it to be clickable"

> "yes, use BPM?" (the label, with the states below)

## The design

- **Small grey text** beside the tempo: `BPM?` (a button, "Detect BPM"), `… BPM`, `124 BPM`, or `– BPM` with no clear beat. Only `BPM?` can be clicked.
- **It follows the tempo.** Decimals show only once the tempo is changed.
- **Setting** under *Listening*: detect the BPM of every track played. Off at first, applies at once without Save, and shows off without the permission.
- **Skipping costs nothing:** detection starts 1.5 s into playing, and a new track cancels the last one's.
- **Saved per track** (`trackBpms`, v28), so a replay needs no request. Not in backups: it can be detected again.

## Permission

`t4.bcbits.com`, already optional for Wrapped's videos (D46). Never a required one: that could disable Crater for existing users on an update.

Chrome carries the click from the player to the worker, asleep or awake, but only until the worker's first `await` (tested 2027-01-01). So the message bus calls handlers right away and the request is the first thing the handler does. Firefox doesn't carry it (bugs 1392624, 1398833), so there a small Crater page opens in a tab and asks.

## Detection

The first version read one 30-second part, and the maintainer found it wrong on "Nüw Idol - Restore": 102 BPM for a track of 128.

> "that snippet can be like in the break section of the track […] we need to get a few samples from different parts and check on them and get the most probable BPM based on that, and maybe something smarter. […] it should be lightweight" (2027-01-01)

- **Parts of 15 seconds**, centred at 25%, 50% and 75% of the track, 0.24 MB each. The worker reads them and the page analyses them, since workers have no Web Audio. A skip cancels whatever is left.
- **`realtime-bpm-analyzer`** (Apache-2.0, licence in `public/licenses/`), loaded on first use, reads each part two ways: the whole sound and the kicks alone.
- **Two clear parts that agree settle it.** Otherwise a third is read and all readings vote, weighed by confidence, so a breakdown counts little. Without a winner it's a dash: no number beats a wrong one.
- **The 4/5 trap:** a busy rhythm over a steady kick can pass for 4/5 of the tempo, as on "Restore". When the kicks give 5/4 of the whole sound's tempo, the kicks win.
- **Saved results carry the method** (`BPM_METHOD`), so a better one detects every track again.

Measured 2027-01-01 on 339 tracks: 306 from GiantSteps Tempo (Beatport previews of 23 genres, BPM annotated by listeners), 10 full tracks with the BPM in their Bandcamp title, and 23 full tracks from our lists with the BPM from a whole-track reading, five of them checked separately. The method was chosen on 205 of them and checked on the other 134.

| | Right | Wrong | Dash | Download |
|---|---|---|---|---|
| One 30 s part | 283 | 13 | 43 | 0.48 MB |
| **Two or three 15 s parts** | 318 | 7 | 14 | 0.54 MB on average, 0.72 at most |
| Whole track | 299 | 9 | 31 | 6–7 MB |

- **Known limit:** results are between 90 and 180, so slower music reads double. Half and double count as right above: 27 of the 318.
- **Unchecked:** Firefox, the browser's own *Deny* button, and *Allow* on the small Crater page. Refused and removed access were tried in Chrome with stand-in answers.
