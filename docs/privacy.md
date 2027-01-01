# Crater privacy policy

**Last updated:** 2027-01-02

Crater is a browser extension for Chrome and Firefox that builds a database of Bandcamp fans and their collections, then uses it to suggest music (*Also bought*, *Crate mates*, *For you*) and to tell the story of your year (*Wrapped*). This policy says what it reads, what it changes, where that data goes, and how to delete it.

## The short version

- Everything Crater collects stays **on your computer**, in your browser's local storage (IndexedDB and `chrome.storage`).
- Crater has **no server**. It does not send your data to us or to anyone else.
- There are **no analytics**, telemetry, crash reporting, ads or trackers.
- Its only network traffic goes to Bandcamp, and is the same kind of request Bandcamp's own website and app make.
- It changes your wishlist, cart or collection only when you click, drag or save something.
- You can delete everything at any time (see "Deleting your data").

## What Crater reads from Bandcamp

Crater only runs on `bandcamp.com` and its subdomains.

- **The page you are viewing.** On Bandcamp pages the extension reads the page's own data: the release you are looking at (title, artist, label, tags, id), your cart, and who is logged in (your Bandcamp fan id and username), so it can tell which collection is yours.
- **Public data about other fans and releases.** To find the people who bought a release, and what else they bought, Crater requests a release's list of supporters, supporters' public profiles and collections (not their wishlists), and release pages. For each fan it stores their fan id, username, display name, picture id, the items in their public collection, and how much you have in common.
- **Artists' and labels' catalogues.** For the *Artist* and *Label* tabs Crater reads their public release lists and pages, and uses Bandcamp's search to find their accounts and releases.
- **Releases of the artists and labels you follow.** About once a week Crater requests each followed account's public list of releases, and the page address of recent ones. It stores them with when it first saw each one.
- **Your own account.** Crater syncs your collection, wishlist, hidden items, gifts you gave, the accounts you follow and your purchases.

## Your login

Release pages, artists' and labels' release lists and catalogue pages, Bandcamp's search and the parts of tracks used for BPM detection are requested without your login.

Your own data, supporter lists, fans' collections and profile pages, and everything involved in changing your wishlist, cart or collection are requested **with your Bandcamp session cookies** (the browser attaches them, as it does for Bandcamp's own pages). This lets Crater read a wishlist you've set to private. Crater cannot read the cookies' values and does not store them.

## Your purchases

When it syncs your account, Crater reads your Bandcamp purchase history. For each line it stores: its id; whether it was an album, track, merch, gift card or something else, and which release; the amount paid and currency; the date; the seller's name and id; whether it was a gift, a pre-order or part of a subscription; any refunded amount; and how many people owned the release when Crater first saw the purchase. Crater uses this for *Wrapped*.

Bandcamp's answer contains other details too, such as email and shipping addresses. Crater does not store them, or any payment details. It does not read your Bandcamp messages.

## What Crater changes on your account

- **Wishlist:** clicking a heart on a recommendation, in a list or in the player adds the release to your wishlist or takes it out. Crater also saves the hearts you click on releases on fans' profile pages.
- **Cart:** clicking a cart button adds the digital release to your cart at its minimum price, or takes it out. Crater keeps a copy of what's in your cart, only for the browser session, to leave those releases out of recommendations.
- **Collection:** dragging a release to a new place saves the new order; *Hide* and *Unhide* hide or show it on your fan page; saving a note or favourite track saves it on Bandcamp.

Nothing changes on your account without one of these actions.

## What is stored, and where

Everything below is stored locally on your device:

- Scanned fans and their collections, release and supporter lists, catalogues you looked at, the recommendation index and the crate-mate leaderboard.
- Your own collection, its order and your notes on it, wishlist, hidden items, gifts given, fan id, username and the time of your last sync.
- The artists, labels and fans you follow: name, page address, picture, location and when you followed them.
- Your purchases, as described above.
- Your tags and stacks.
- Releases you hid, and the scan queue.
- What you've heard: the releases and tracks you played past your set time, or marked as heard, and when.
- For *Wrapped*: since when a release was on your wishlist, the wishlist and cart changes you made through Crater, and yearly counts of what was scanned.
- The BPM of tracks you had it detected for.
- Releases of the accounts you follow, when each account was last checked, and the accounts you muted there.
- Your settings, the scanner's pacing state (back-off, daily request count), a log of recent errors, small interface preferences and when you last opened *New from your follows*, in `chrome.storage.local`.
- Your cart and a short-lived list of release pages open in tabs, in `chrome.storage.session` (cleared when the browser closes).

All recommendations are computed on your device from this data.

## Files you save

You can save a backup of the whole database (including your tags, your purchases and what you paid), your tags, CSV lists of your wishlist, collection or *For you* picks, and *Wrapped* images and videos. *Copy diagnostics* copies the version, your browser, the scanner's state and recent errors to your clipboard for a bug report. These go only where you put them.

## What is sent to third parties

Nothing. Besides Bandcamp, Crater does not transmit stored data anywhere. Cover art and avatars are loaded from Bandcamp's image servers (`bcbits.com`), and Crater's player streams tracks from Bandcamp (`bandcamp.com` and `t4.bcbits.com`).

When you use the player's *BPM?* button, turn on automatic BPM detection or save a *Wrapped* video, your browser asks you to allow Crater to read Bandcamp's music server (`t4.bcbits.com`). *Wrapped* also asks for its image server (`f4.bcbits.com`). Crater then downloads what it needs from Bandcamp, such as short parts of the track you're playing, and works on it on your device. It sends no cookies or stored data with those requests.

We do not sell, share or use your data for advertising or credit decisions, and we do not use it for anything other than the extension's single purpose.

## Permissions

- **Access to `bandcamp.com` and its subdomains:** to run on Bandcamp pages and make the requests above.
- **`storage`:** to keep settings and small working state.
- **`unlimitedStorage`:** so a large database isn't cut off by the browser's limit.
- **`alarms`:** to carry on scanning and daily clean-up in the background.
- **`declarativeNetRequestWithHostAccess`:** Bandcamp only accepts wishlist, cart and collection changes that appear to come from `bandcamp.com`, so Crater sets that on its own such requests. It does not block or read your browsing.
- **`t4.bcbits.com` and `f4.bcbits.com` (optional):** asked for only for the features above.

## Deleting your data

- **Clear all data:** open the Crater popup and use **Clear all data**. It empties the database, including scanned fans and collections, your synced collection, wishlist, follows and purchases, your tags and stacks, hidden releases, heard marks and the scan queue. Your settings, interface preferences, error log and today's request count are kept. Your own account syncs again on your next Bandcamp page.
- **Over time:** Crater forgets fans it hasn't seen for 30 days, apart from your crate mates. *Free up space* in the popup does it sooner.
- **Uninstall:** removing the extension from your browser's extensions page (`chrome://extensions` in Chrome, `about:addons` in Firefox) deletes all of its stored data, including settings. Files you saved stay.

Because the data never leaves your device, we can't see it and have nothing to delete on our side.

## Children

Crater is not directed at children.

## Changes

If this policy changes, the new version will be published at the same address with a new date.

## Contact

[st.nuriar@gmail.com](mailto:st.nuriar@gmail.com)
