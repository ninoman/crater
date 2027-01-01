# D73. Wrapped's year and wording follow the month

Decided 2027-01-02, relayed by the coordinator. Refines [D44](D44-crater-wrapped.md).

## The year

The maintainer: "As we keep this open till January 30, it should count the last year in January."

- In January, Wrapped tells the year that just ended: the page, the summary and the sub-genre reads.
- What was bought, wishlisted or released by a follow after 31 December isn't part of it.
- The end stays 31 January, as D44 records.

## The wording

The maintainer: "If the year is like, if the user is checking it in December, we should show this year. If they are checking it in January, we should say 2026 or 2027, so on."

- **December:** "this year", "last year", "so far", "yet".
- **January:** the year by name ("In 2026 you were a", "up from 120 in 2025"), and for too few buys "Not enough in 2026 for a story" / "0 buys in 2026".
- One helper, `wrapped/yearWords.ts`, decides it from `wrappedSeason`, so saved images and videos carry the slide's wording.
- Award titles ("Crate mate of the year", "A good year for digging") stay.
