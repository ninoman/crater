# D61. Keep release dates on items

**APPROVED 2026-12-15** (relayed by the coordinator from the maintainer). Area: Data & scanning. Ships with [D60](D60-artist-and-label-tabs.md).

The maintainer, after D60's "Latest" moved to real release dates: "maybe we should start to keeping it. So we don't need to prefill the data for the older uh, releases we get, but just the ones we are fetching new, we can save the release date as well and use that", then "lets do ith with the artist/label release".

## Rule

- `ItemRecord.releaseDate`: ms since epoch, or null/absent when unknown. Stored only when known (`StoredItem.releaseDate`), like the other optional fields (D19).
- Filled only from responses we already fetch. No new requests, no backfill:
  - **Release pages** (opening one, and release scan jobs): `data-tralbum` `current.release_date`, else `album_release_date` (a track page has only the album's).
  - **`band_details`** (follow reads, D23; the catalog job, D60): each discography entry's `release_date`, set on items we already have.
  - **`tralbum_details`** (follow reads' details, wishlist cards): `release_date`.
- **Never overwrite a known date with null.** A response without a date leaves the stored one. A collection page has no date and keeps it too.
- Collection pages carry no date, so items seen only there stay undated until one of the reads above touches them.

## Schema and backups

No index, so no new schema version: it rides with D60's v27, as neither has shipped. Backups include it, since it's item data (unlike D60's `catalogs` cache).

## Use

D60's "Latest" sort takes the catalogue's own `band_details` date, and falls back to the item's `releaseDate` when the catalogue entry has none.
