# Changelog

## [1.3.1](https://github.com/ninoman/crater/compare/v1.3.0...v1.3.1) (2027-01-01)


### Bug Fixes

* **wrapped:** tell and name last year's story in January (D44, D73) ([#168](https://github.com/ninoman/crater/issues/168)) ([6ad92c8](https://github.com/ninoman/crater/commit/6ad92c87e42f7160b303e91c6059b19fd7471e24))

## [1.3.0](https://github.com/ninoman/crater/compare/v1.2.0...v1.3.0) (2027-01-01)


### Features

* **player:** only one Bandcamp tab plays at a time (D70) ([#166](https://github.com/ninoman/crater/issues/166)) ([be47c74](https://github.com/ninoman/crater/commit/be47c744655430ab34ade5df4fa6e6370c588c68))
* **player:** tempo control and track BPM on every player (D71, D72) ([#167](https://github.com/ninoman/crater/issues/167)) ([6b43bd5](https://github.com/ninoman/crater/commit/6b43bd57605ae23a5ebecd7ff96442cfa8a0fdbd))


### Bug Fixes

* **crate-mates:** keep release pages loading while crate mates are rebuilt ([#165](https://github.com/ninoman/crater/issues/165)) ([15c0047](https://github.com/ninoman/crater/commit/15c0047cd5c5d1c2a3c9ff38a1f05f6a6282a5b9))
* **storage:** keep release pages loading while old fans are forgotten ([#163](https://github.com/ninoman/crater/issues/163)) ([17b2ca9](https://github.com/ninoman/crater/commit/17b2ca9b4aa84e16e66c047b32fffaffd6510716))

## [1.2.0](https://github.com/ninoman/crater/compare/v1.1.0...v1.2.0) (2026-12-25)


### Features

* **lists:** highlight the playing row ([#159](https://github.com/ninoman/crater/issues/159)) ([5e85c11](https://github.com/ninoman/crater/commit/5e85c116dc34ea9363ee7deafec3a5327ca2defb))
* **player:** our docked player on other fans' profiles (D69) ([#162](https://github.com/ninoman/crater/issues/162)) ([def3623](https://github.com/ninoman/crater/commit/def3623b1a7c574c876fc0569cf0af118fbf052c))
* **player:** track name opens that track's page ([#161](https://github.com/ninoman/crater/issues/161)) ([ada1343](https://github.com/ninoman/crater/commit/ada1343f9e39e2be1c2fc8f77ed638f094b6136e))

## [1.1.0](https://github.com/ninoman/crater/compare/v1.0.0...v1.1.0) (2026-12-17)


### Features

* **storage:** unlimitedStorage and Free up space in the popup (D68) ([#158](https://github.com/ninoman/crater/issues/158)) ([1693838](https://github.com/ninoman/crater/commit/1693838d6ebf486027b45bda37722c64f81b1126))


### Bug Fixes

* **preview:** play even when the release date can't be saved ([#157](https://github.com/ninoman/crater/issues/157)) ([7638bfc](https://github.com/ninoman/crater/commit/7638bfcc29ef7cc5b8f608fd2301d407f5c9357a))


### Performance Improvements

* **lists:** render only the rows in view in long Dig deeper lists (D67) ([#155](https://github.com/ninoman/crater/issues/155)) ([d6d46d6](https://github.com/ninoman/crater/commit/d6d46d655b725690b7da2fa296a6d30c8e5ce9e4))

## [1.0.0](https://github.com/ninoman/crater/compare/v0.33.0...v1.0.0) (2026-12-17)


### Features

* **lists:** heard rows stay in place while digging (D65) ([#153](https://github.com/ninoman/crater/issues/153)) ([4f7dffd](https://github.com/ninoman/crater/commit/4f7dffda8e7260acc0fe5ee0c36f155e9afc82d7))
* **settings:** raise the daily request budget maximum to 50,000 (D05) ([#149](https://github.com/ninoman/crater/issues/149)) ([0ecbfaa](https://github.com/ninoman/crater/commit/0ecbfaa770cff7b335ca7c64f2e554b9dadf24b8))
* **settings:** reorder the panel, pick the preview start track, drop notifications (D63, D64) ([#151](https://github.com/ninoman/crater/issues/151)) ([7ed087f](https://github.com/ninoman/crater/commit/7ed087f363dfb4f98223645fdfb0dc9bb91dce3e))


### Bug Fixes

* **cart:** show what's already in the cart on list rows and the inline player after a reload ([#152](https://github.com/ninoman/crater/issues/152)) ([0732eb9](https://github.com/ninoman/crater/commit/0732eb9ea97f106ff8a9f5bd08f3f55c7985d532))


### Miscellaneous Chores

* release 1.0.0 (D66) ([#154](https://github.com/ninoman/crater/issues/154)) ([1604596](https://github.com/ninoman/crater/commit/1604596455979c203bacbbda34a15fd53bb33cc3))

## [0.33.0](https://github.com/ninoman/crater/compare/v0.32.0...v0.33.0) (2026-12-16)


### Features

* **tags:** delete a tag from its filter chip, and focus the tag input on open ([#147](https://github.com/ninoman/crater/issues/147)) ([b09c4f0](https://github.com/ninoman/crater/commit/b09c4f0608b6771d1412331b763baff9d8da797d))


### Bug Fixes

* **catalog:** date every Artist/Label tab release, newest first, and retry held-up reads (D62) ([#145](https://github.com/ninoman/crater/issues/145)) ([949143e](https://github.com/ninoman/crater/commit/949143e00804a2644635361d358415a39e9b22ce))

## [0.32.0](https://github.com/ninoman/crater/compare/v0.31.1...v0.32.0) (2026-12-15)


### Features

* **catalog:** Artist and Label tabs in the release sidebar, keep release dates (D60, D61) ([#142](https://github.com/ninoman/crater/issues/142)) ([cff2f95](https://github.com/ninoman/crater/commit/cff2f95c53e5181032dd3b70ec24c02a5fb558be))


### Bug Fixes

* **player:** mute until the start seek lands so no blip plays from 0:00 ([#143](https://github.com/ninoman/crater/issues/143)) ([703cf65](https://github.com/ninoman/crater/commit/703cf65e5175e9da4830a3ac813433c711f9326c))
* **player:** reserve prev/next for albums so the player doesn't shift ([#139](https://github.com/ninoman/crater/issues/139)) ([88f6381](https://github.com/ninoman/crater/commit/88f63818159ec8ddf169adbf4cf6be39ff8649f0))
* **sidebar:** align Track/Artist labels with their tag rows ([#141](https://github.com/ninoman/crater/issues/141)) ([e13d52f](https://github.com/ninoman/crater/commit/e13d52f4de238367ba20a4195d5b53a7c0098be7))

## [0.31.1](https://github.com/ninoman/crater/compare/v0.31.0...v0.31.1) (2026-12-14)


### Bug Fixes

* **bandcamp:** accept numeric is_downloadable on owned release pages ([#137](https://github.com/ninoman/crater/issues/137)) ([ce04ce5](https://github.com/ninoman/crater/commit/ce04ce55b4b63271e5e9e300272f8fa3c830ff0f))

## [0.31.0](https://github.com/ninoman/crater/compare/v0.30.0...v0.31.0) (2026-12-10)


### Features

* **ui:** fixed filter row so search never moves ([#134](https://github.com/ninoman/crater/issues/134)) ([42951dd](https://github.com/ninoman/crater/commit/42951dd233e4755916649b84c7e6d25788f38b99))


### Bug Fixes

* **backup:** imports run in the background, export hang fixed, scanner pauses during backups (D57) ([#133](https://github.com/ninoman/crater/issues/133)) ([d8c2c67](https://github.com/ninoman/crater/commit/d8c2c679201a04f76fc07bcdbc5dd9bc2793d5a5))
* **player:** one player per page, kept across profile tabs ([#135](https://github.com/ninoman/crater/issues/135)) ([7554b5d](https://github.com/ninoman/crater/commit/7554b5dd0e294c338e0729d006947710726592ba))
* **stacks:** ready callout only after a read you start ([#136](https://github.com/ninoman/crater/issues/136)) ([289246b](https://github.com/ninoman/crater/commit/289246ba36683cd917993aafb1e0cc2e3f691dea))
* **wrapped:** read purchases after an import before showing the story (D52) ([#131](https://github.com/ninoman/crater/issues/131)) ([db568bb](https://github.com/ninoman/crater/commit/db568bbe2bc5ae421ebc62422dfc8d6b0ea6a165))

## [0.30.0](https://github.com/ninoman/crater/compare/v0.29.0...v0.30.0) (2026-12-07)


### Features

* **wrapped:** turn Wrapped on for everyone (D54) ([#128](https://github.com/ninoman/crater/issues/128)) ([00899cc](https://github.com/ninoman/crater/commit/00899cce8ddd620665fb9d5ffaa618730ae99f8d))

## [0.29.0](https://github.com/ninoman/crater/compare/v0.28.0...v0.29.0) (2026-12-07)


### Features

* **diagnostics:** log profile-sync and Wrapped errors (D53) ([#125](https://github.com/ninoman/crater/issues/125)) ([371170d](https://github.com/ninoman/crater/commit/371170d5b292da1982aba055eb19fdfd21d226c0))
* **wrapped:** waiting screen while your first sync reads purchases (D52) ([#127](https://github.com/ninoman/crater/issues/127)) ([82a705b](https://github.com/ninoman/crater/commit/82a705b9fb698cd59182400ccf691ad04ce680f6))

## [0.28.0](https://github.com/ninoman/crater/compare/v0.27.0...v0.28.0) (2026-12-07)


### Features

* **wrapped:** show its ways in only after the first full sync (D51) ([#122](https://github.com/ninoman/crater/issues/122)) ([f02b598](https://github.com/ninoman/crater/commit/f02b598c640d45a618134ac2e4691737144a130d))

## [0.27.0](https://github.com/ninoman/crater/compare/v0.26.1...v0.27.0) (2026-12-07)


### Features

* **wrapped:** build the real Wrapped summary, with genres and sub-genres (D44) ([#113](https://github.com/ninoman/crater/issues/113)) ([7c90185](https://github.com/ninoman/crater/commit/7c90185f658b8bc34035f8447b88b34ee4536bf0))
* **wrapped:** Crater Wrapped story app with music, covers and ways in (D44) ([#115](https://github.com/ninoman/crater/issues/115)) ([8124dc2](https://github.com/ninoman/crater/commit/8124dc2c56607399238328081a98499e4642cfe6))
* **wrapped:** credit a duo's buys to each member known solo (D48) ([#118](https://github.com/ninoman/crater/issues/118)) ([a7791b6](https://github.com/ninoman/crater/commit/a7791b6a8471e03277ea804e7bdcd99addb4673f))
* **wrapped:** drop the popup card, replay row and toolbar badge (D50) ([#121](https://github.com/ninoman/crater/issues/121)) ([20e01f3](https://github.com/ninoman/crater/commit/20e01f3d6ff8874f28ee9fde7479311a0fd33aff))
* **wrapped:** purchases parser, amounts paid and records for 2027 (D44) ([#112](https://github.com/ninoman/crater/issues/112)) ([10a03de](https://github.com/ninoman/crater/commit/10a03de59560b11fe50a032f8c2581c101e9476c))
* **wrapped:** rank top artists and labels by full releases, tracks break ties (D47) ([#117](https://github.com/ninoman/crater/issues/117)) ([28fafc4](https://github.com/ninoman/crater/commit/28fafc4e2cd3bf5c58ff27cc02967a29dd51dac5))
* **wrapped:** save a slide as a 15 s video with its music, save menu and control rail (D46) ([#119](https://github.com/ninoman/crater/issues/119)) ([cf09ccc](https://github.com/ninoman/crater/commit/cf09ccc01c8d1dd9031f3de855d6d877fc0dd217))
* **wrapped:** save each slide as an image, shorter loading animation (D45) ([#116](https://github.com/ninoman/crater/issues/116)) ([e93e75a](https://github.com/ninoman/crater/commit/e93e75a7b79731b02d3a81e6a1328833eaf94098))
* **wrapped:** stats for all 15 Wrapped slides (D44) ([#110](https://github.com/ninoman/crater/issues/110)) ([eab00fc](https://github.com/ninoman/crater/commit/eab00fcec6bf981370ba739805a294681b3cf93e))


### Bug Fixes

* **cart:** custom-domain album-only tracks open their page instead of the cart (D42) ([#114](https://github.com/ninoman/crater/issues/114)) ([a0bd812](https://github.com/ninoman/crater/commit/a0bd812f2e449ee3458e2deadb15434c3bbd67bf))

## [0.26.1](https://github.com/ninoman/crater/compare/v0.26.0...v0.26.1) (2026-12-04)


### Bug Fixes

* **fan-page:** read the in-common count in any language ([#107](https://github.com/ninoman/crater/issues/107)) ([7541d27](https://github.com/ninoman/crater/commit/7541d2743aeed56c53329d728e6035b5f53b6f3b))

## [0.26.0](https://github.com/ninoman/crater/compare/v0.25.0...v0.26.0) (2026-12-04)


### Features

* **heard:** setting for how many seconds count a track as heard (D40) ([#100](https://github.com/ninoman/crater/issues/100)) ([3222127](https://github.com/ninoman/crater/commit/3222127ff6e6836ec89daf7d3cadc219f0233cfd))
* **ui:** cart and wishlist heart on the wishlist player (D41) ([#104](https://github.com/ninoman/crater/issues/104)) ([64925f6](https://github.com/ninoman/crater/commit/64925f65714aead9eedf3eb1f3b6df8f49d8aa65))


### Bug Fixes

* **cart:** add at the price on offer (minimum_price_nonzero) ([#105](https://github.com/ninoman/crater/issues/105)) ([7b6103f](https://github.com/ninoman/crater/commit/7b6103f1c5c6387f30521f703bb7b61f3cf8446a))
* **cart:** stop album-only tracks from wiping the cart (D42) ([#101](https://github.com/ninoman/crater/issues/101)) ([3cc4a7b](https://github.com/ninoman/crater/commit/3cc4a7ba6e5949fb34e4a5c120930037bd625f08))
* **ui:** pin release tag labels to the first chip line ([#103](https://github.com/ninoman/crater/issues/103)) ([2dbd1a6](https://github.com/ninoman/crater/commit/2dbd1a674eb6cb3f6d11392bea4aa31568474612))

## [0.25.0](https://github.com/ninoman/crater/compare/v0.24.0...v0.25.0) (2026-12-03)


### Features

* **sync:** sync your own collection on every profile visit (D39) ([#98](https://github.com/ninoman/crater/issues/98)) ([35902bc](https://github.com/ninoman/crater/commit/35902bcc89516eb2d11af33742fb0395e5f916c6))

## [0.24.0](https://github.com/ninoman/crater/compare/v0.23.0...v0.24.0) (2026-12-02)


### Features

* **heard:** a release is heard once every track is ([#94](https://github.com/ninoman/crater/issues/94)) ([7f888d7](https://github.com/ninoman/crater/commit/7f888d7d190dc60047466ca3fa6110a75b973952))
* **stacks:** Hide heard checkbox on the Stack tab ([#95](https://github.com/ninoman/crater/issues/95)) ([30c0840](https://github.com/ninoman/crater/commit/30c0840ea03f8d5637dfd60e7d7a4a6db0098365))
* **stacks:** New stack reads as an action; drop the Preview tooltip ([#90](https://github.com/ninoman/crater/issues/90)) ([233bdf5](https://github.com/ninoman/crater/commit/233bdf5c1ac7d07668e4322c50d4bc3484ea65fb))
* **wishlist:** open the tag picker as soon as a heart adds ([#93](https://github.com/ninoman/crater/issues/93)) ([d34751d](https://github.com/ninoman/crater/commit/d34751d6dd5a0496c9bd77fb0fbb5209fe83616d))

## [0.23.0](https://github.com/ninoman/crater/compare/v0.22.0...v0.23.0) (2026-11-30)


### Features

* **release:** tag the release and its artist from the sidebar ([#88](https://github.com/ninoman/crater/issues/88)) ([9f9c4fe](https://github.com/ninoman/crater/commit/9f9c4fe6cb4b122aeae022629dfacef6a9d62f65))

## [0.22.0](https://github.com/ninoman/crater/compare/v0.21.1...v0.22.0) (2026-11-30)


### Features

* **cart:** cart button for the playing track in the player ([#80](https://github.com/ninoman/crater/issues/80)) ([7bb05a9](https://github.com/ninoman/crater/commit/7bb05a9f9324a501bc707f78c9c2b7ba8bcb525a))
* **collection:** hide releases, keep Bandcamp's card parts, add hidden items and gifts given tabs ([#84](https://github.com/ninoman/crater/issues/84)) ([9bc6bcb](https://github.com/ninoman/crater/commit/9bc6bcb34719afa69c623ab561d36d9f5b576e1b))
* **preview:** setting to start recommendation previews past the intro ([#82](https://github.com/ninoman/crater/issues/82)) ([875a27d](https://github.com/ninoman/crater/commit/875a27dd827933db1c6b2f088417dc0286970bfa))
* **stacks:** picks from a set of releases ([#83](https://github.com/ninoman/crater/issues/83)) ([6010b02](https://github.com/ninoman/crater/commit/6010b02ffa5496abe9980d31f9b6ef107351925b))


### Bug Fixes

* **profile:** move "not seeing a purchase?" next to "gifts given" ([9c95bac](https://github.com/ninoman/crater/commit/9c95bac5b27026ed690f4357fd2003464965daac))
* **sidebar:** show Also bought early picks at once when supporters are read ([#87](https://github.com/ninoman/crater/issues/87)) ([1a98af4](https://github.com/ninoman/crater/commit/1a98af4a8f436aa5602fc22a9b9ddb5d4b4a7e76))

## [0.21.1](https://github.com/ninoman/crater/compare/v0.21.0...v0.21.1) (2026-11-25)


### Bug Fixes

* audit fixes for tab, import and scanner races; cart and heart on custom domains ([#78](https://github.com/ninoman/crater/issues/78)) ([b60c091](https://github.com/ninoman/crater/commit/b60c0916cc21aada5e40d357abcfa4d796d3be47))

## [0.21.0](https://github.com/ninoman/crater/compare/v0.20.0...v0.21.0) (2026-11-18)


### Features

* **tags:** setting to turn tagging off ([#76](https://github.com/ninoman/crater/issues/76)) ([68455ea](https://github.com/ninoman/crater/commit/68455ead31196d6b3e1d7d8a6508000e65beb5d4))

## [0.20.0](https://github.com/ninoman/crater/compare/v0.19.0...v0.20.0) (2026-11-16)


### Features

* **sidebar:** nudge back to the collapsed sidebar once picks are strong ([#74](https://github.com/ninoman/crater/issues/74)) ([fa4cb1b](https://github.com/ninoman/crater/commit/fa4cb1b2643b92783c6a3837e50ac6ffaa1f3ff0))

## [0.19.0](https://github.com/ninoman/crater/compare/v0.18.0...v0.19.0) (2026-11-13)


### Features

* **collection:** keep Bandcamp's collection order and drag to reorder ([#71](https://github.com/ninoman/crater/issues/71)) ([08e1f92](https://github.com/ninoman/crater/commit/08e1f9261029ffb819d80e3914c891a894804f9a))
* **crate-mates:** show progress while the first crate mates are found ([#72](https://github.com/ninoman/crater/issues/72)) ([cf93dff](https://github.com/ninoman/crater/commit/cf93dff09f3b710dd6be1ec434765f1f98d4d3ad))

## [0.18.0](https://github.com/ninoman/crater/compare/v0.17.0...v0.18.0) (2026-11-11)


### Features

* **recommendations:** wishlist and cart from rows and the player ([#70](https://github.com/ninoman/crater/issues/70)) ([d09b09a](https://github.com/ninoman/crater/commit/d09b09a242157271c26de9a9c0f5d4785571b634))


### Bug Fixes

* **profile:** say "past 12 mo" instead of "this year" ([#68](https://github.com/ninoman/crater/issues/68)) ([db563a7](https://github.com/ninoman/crater/commit/db563a77e2cccd8f83b086f48ab117bf0cee10cd))

## [0.17.0](https://github.com/ninoman/crater/compare/v0.16.0...v0.17.0) (2026-11-10)


### Features

* **db:** forget unseen fans after 30 days, keeping crate mates ([#65](https://github.com/ninoman/crater/issues/65)) ([22213bb](https://github.com/ninoman/crater/commit/22213bb7ae1b67a87fc874f5c1e60c8021650f34))


### Bug Fixes

* **crate-mates:** rank Lately by album rarity and damp quiet fans ([#66](https://github.com/ninoman/crater/issues/66)) ([2c85ffa](https://github.com/ninoman/crater/commit/2c85ffa33d98d5d67244263ed7690edc6439e7e0))

## [0.16.0](https://github.com/ninoman/crater/compare/v0.15.0...v0.16.0) (2026-11-06)


### Features

* **scanner:** "Try again" on the parser-broken notice ([#63](https://github.com/ninoman/crater/issues/63)) ([6b605b1](https://github.com/ninoman/crater/commit/6b605b12226d9b180afb64261448e62784e7c520))

## [0.15.0](https://github.com/ninoman/crater/compare/v0.14.0...v0.15.0) (2026-11-05)


### Features

* **db:** pack ownership one record per fan ([#60](https://github.com/ninoman/crater/issues/60)) ([7ba5400](https://github.com/ninoman/crater/commit/7ba5400371cd7412159cc9194b426fc8fd1e2727))

## [0.14.0](https://github.com/ninoman/crater/compare/v0.13.0...v0.14.0) (2026-11-05)


### Features

* **scanner:** log scanner errors and add "Copy diagnostics" ([#58](https://github.com/ninoman/crater/issues/58)) ([ff8b868](https://github.com/ninoman/crater/commit/ff8b8684660d3c2e34298f62cf97eace1bb08cac))

## [0.13.0](https://github.com/ninoman/crater/compare/v0.12.0...v0.13.0) (2026-11-04)


### Features

* **deep-cuts:** lower the default supporter cap to 15 ([#50](https://github.com/ninoman/crater/issues/50)) ([95a6d8b](https://github.com/ninoman/crater/commit/95a6d8b737a1f59aa76b282a0224fb77fbb03366))
* **player:** add previous / next track and start on the most-bought track ([#48](https://github.com/ninoman/crater/issues/48)) ([95a6d8b](https://github.com/ninoman/crater/commit/95a6d8b737a1f59aa76b282a0224fb77fbb03366))
* **profile:** play every profile tab in one docked player ([#52](https://github.com/ninoman/crater/issues/52)) ([95a6d8b](https://github.com/ninoman/crater/commit/95a6d8b737a1f59aa76b282a0224fb77fbb03366))
* **scanner:** screen seed fans by profile and drop closed releases from the queue ([#53](https://github.com/ninoman/crater/issues/53)) ([95a6d8b](https://github.com/ninoman/crater/commit/95a6d8b737a1f59aa76b282a0224fb77fbb03366))


### Bug Fixes

* **for-you:** stop scan refreshes from leaving the tab loading ([#51](https://github.com/ninoman/crater/issues/51)) ([95a6d8b](https://github.com/ninoman/crater/commit/95a6d8b737a1f59aa76b282a0224fb77fbb03366))
* **ui:** enlarge the play/stop icon on collection covers ([#49](https://github.com/ninoman/crater/issues/49)) ([95a6d8b](https://github.com/ninoman/crater/commit/95a6d8b737a1f59aa76b282a0224fb77fbb03366))

## [0.12.0](https://github.com/ninoman/crater/compare/v0.11.0...v0.12.0) (2026-11-04)


### Features

* **also-bought:** add a "Count album buyers" switch and clearer reason line ([#43](https://github.com/ninoman/crater/issues/43)) ([ca2a9f1](https://github.com/ninoman/crater/commit/ca2a9f1eb5055944d465df886acaf6d96a9b1e1f))
* **sidebar:** keep Also bought's order through re-scores ([#47](https://github.com/ninoman/crater/issues/47)) ([e133c1e](https://github.com/ninoman/crater/commit/e133c1e961bd0656ca6784394dd116ecafd1d624))


### Bug Fixes

* **lists:** stop marking heard releases in your collection and wishlist ([#46](https://github.com/ninoman/crater/issues/46)) ([1bb4970](https://github.com/ninoman/crater/commit/1bb49705cada96e63a4037fd63f4a1baa3be7c66))
* **player:** keep the playing release in place when a reload drops it ([#45](https://github.com/ninoman/crater/issues/45)) ([29e44f3](https://github.com/ninoman/crater/commit/29e44f3f5211cdd7ed2ff22cb087fb64ad290acc))

## [0.11.0](https://github.com/ninoman/crater/compare/v0.10.0...v0.11.0) (2026-11-02)


### Features

* add a Firefox build ([#36](https://github.com/ninoman/crater/issues/36)) ([d1e7488](https://github.com/ninoman/crater/commit/d1e7488d7538b72aa7e9a40163618737123927c8))


### Bug Fixes

* **ui:** stop the skeleton shimmer jumping when it loops ([#37](https://github.com/ninoman/crater/issues/37)) ([48a2e92](https://github.com/ninoman/crater/commit/48a2e9207fe4757b4d7cc120f45075e56fc00a67))

## [0.10.0](https://github.com/ninoman/crater/compare/v0.9.1...v0.10.0) (2026-11-02)


### Features

* combine pending PRs [#29](https://github.com/ninoman/crater/issues/29)–[#33](https://github.com/ninoman/crater/issues/33) ([#34](https://github.com/ninoman/crater/issues/34)) ([95f1326](https://github.com/ninoman/crater/commit/95f1326594f162fd4cc575b3a0ca8301b01da837))

## [0.9.1](https://github.com/ninoman/crater/compare/v0.9.0...v0.9.1) (2026-10-30)


### Bug Fixes

* **scanner:** stop calling failed requests offline, and add Try again ([#27](https://github.com/ninoman/crater/issues/27)) ([4393115](https://github.com/ninoman/crater/commit/4393115b36719aefa3877a42cef40203192e1e2a))

## [0.9.0](https://github.com/ninoman/crater/compare/v0.8.1...v0.9.0) (2026-10-29)


### Features

* **popup:** move backups, CSV export and clear data to a Data tab ([#25](https://github.com/ninoman/crater/issues/25)) ([4eb8bc9](https://github.com/ninoman/crater/commit/4eb8bc977d99f111ece64e6205950938c376451b))

## [0.8.1](https://github.com/ninoman/crater/compare/v0.8.0...v0.8.1) (2026-10-29)


### Bug Fixes

* **scanner:** keep scanning through network errors and custom domains ([#23](https://github.com/ninoman/crater/issues/23)) ([3b6c7a0](https://github.com/ninoman/crater/commit/3b6c7a0851aeb12da78c72f5f7945af973b487e3))

## [0.8.0](https://github.com/ninoman/crater/compare/v0.7.0...v0.8.0) (2026-10-29)


### Features

* **scanner:** scan the seed backlog horizontally ([#21](https://github.com/ninoman/crater/issues/21)) ([883803e](https://github.com/ninoman/crater/commit/883803ebdc49b6b2efa81d89aa9b1dc086f44cd5))

## [0.7.0](https://github.com/ninoman/crater/compare/v0.6.0...v0.7.0) (2026-10-29)


### Features

* **profile:** quick loads show a toolbar line over placeholders; first scan waits without them ([c83cbfe](https://github.com/ninoman/crater/commit/c83cbfe370f4eb9d1014240ccc9b9e8d7e7caf4a))
* **profile:** quick loads show a toolbar line over placeholders; first scan waits without them ([07ffde1](https://github.com/ninoman/crater/commit/07ffde1ca57307c60262b8cda8decf323aca7089))


### Bug Fixes

* **scanner:** list track-only releases fully and keep crate mates fresh ([cc371d5](https://github.com/ninoman/crater/commit/cc371d535ef3da0fc670fc6d47ebe8f9fe69fc91))
* **scanner:** list track-only releases fully and keep crate mates fresh ([09026d6](https://github.com/ninoman/crater/commit/09026d6254191cae6ef42effe13f8dfc025a8004))

## [0.6.0](https://github.com/ninoman/crater/compare/v0.5.0...v0.6.0) (2026-10-28)


### Features

* add =D logo as the extension icon ([6c0762e](https://github.com/ninoman/crater/commit/6c0762e9328d3b173d6a87c1ca2ded2d7c22c767))
* add following and tags tables with their repos (ROADMAP following tags 5, 7) ([f90f48a](https://github.com/ninoman/crater/commit/f90f48acac778bdb554ee7caae5faf34c3b575c2))
* cautious shares, omnivore votes and a warm-up for Also bought ([b1f3937](https://github.com/ninoman/crater/commit/b1f3937864e8a19de6fabf6c625674f052a585e7))
* **content:** page badges (owned / wishlist / N twins) next to release links ([05a78fa](https://github.com/ninoman/crater/commit/05a78fa801557c7396869c6accc62f5600ef1fd5))
* **db:** slim items and ownership storage, gzip full backups ([9a633eb](https://github.com/ninoman/crater/commit/9a633ebe853856d7624814265204cb9150399366))
* **deep-cuts:** For you Deep cuts mode, reason line and owner-limit setting ([7896327](https://github.com/ninoman/crater/commit/78963279f8564fba2c18d2454aaf503088747572))
* **deep-cuts:** scorer, worker and getForYou deep mode ([e880db7](https://github.com/ninoman/crater/commit/e880db7cdaebc57215053023a131d38d4f0cd0ad))
* **eval:** offline holdout eval for deep cuts ([c0b02ed](https://github.com/ninoman/crater/commit/c0b02ed07584c04e984175e6062168b4ecdaeda9))
* **export:** CSV export of wishlist, collection and For you from the popup ([12d01a3](https://github.com/ninoman/crater/commit/12d01a3381daf38ea18c3fd453517cd136669e3b))
* **filters:** filter bar on For you, Also bought and Crate mates' latest ([467528a](https://github.com/ninoman/crater/commit/467528acf96862085857eac65871670d475d904f))
* **filters:** filter For you, Also bought and Crate mates' latest in the worker ([7c8f0b3](https://github.com/ninoman/crater/commit/7c8f0b3647c863bcb9cc2bfdb84e162c29912a8b))
* **filters:** read and store the facts lists can be filtered by ([a661154](https://github.com/ninoman/crater/commit/a66115435f7a13ac277b7681ee31a49da1393c6e))
* following and tag messages, batched twin standings and hooks (ROADMAP following tags 8) ([b67346f](https://github.com/ninoman/crater/commit/b67346f2b13960b655b5fc44ca14c2db21acf99f))
* **follows:** New from your follows tab and release notifications ([7e0333e](https://github.com/ninoman/crater/commit/7e0333eaa9caf674a2a7c895ab5e82b055af8ba1))
* **for-you:** Fresh mode from lately twins' recent buys ([609011f](https://github.com/ninoman/crater/commit/609011f8fab4b3475885de734e7a406bb8b9758e))
* full database export and import in popup settings ([a1c85e8](https://github.com/ninoman/crater/commit/a1c85e8e7d558fa17ebc29b79211b067fea6215d))
* **lists:** dock the wishlist preview at the bottom of the window ([7725869](https://github.com/ninoman/crater/commit/7725869bfae1783ea9c733cb49d27faad63d2c71))
* **lists:** heard badge and dimmed covers on wishlist and collection cards ([5ada879](https://github.com/ninoman/crater/commit/5ada879d8e01eaac0b4dbfba7131efdf0870c290))
* **lists:** sort, notes and buy next, collection takeover and Friday shortlist ([a4b7e6f](https://github.com/ninoman/crater/commit/a4b7e6f9678fda9cf107c6fbaaedd11714f4ae1d))
* make database import all-or-nothing and pause the scanner during it ([db1a39d](https://github.com/ninoman/crater/commit/db1a39d974de1bfb7de108c6db8f01de4b70a878))
* move following-card checkbox into its own CardSelect component ([e7ec446](https://github.com/ninoman/crater/commit/e7ec4467c9d607777e0c620bc6d5343b6868852d))
* parse Bandcamp's items-in-common count from a signed-in fan page ([c70c4c0](https://github.com/ninoman/crater/commit/c70c4c07e2be5341c41efc5dfa102848e4f4bcb8))
* parse followings and build Bandcamp-style follow cards (ROADMAP Following tags 4) ([1912cf0](https://github.com/ninoman/crater/commit/1912cf0bd563b542970f05371dc376b7ff33c893))
* play from the cover, steadier preview box, friendlier reason line ([539af79](https://github.com/ninoman/crater/commit/539af79b5fb3a76b963f733e056ada0a80a5cec9))
* play previews in our own player with a seek bar ([51c4d3a](https://github.com/ninoman/crater/commit/51c4d3a30ec1c9a8c75a6e043e2411da5ebf5cf3))
* **profile:** group For you, Crate mates' latest and New from follows ([bda01ee](https://github.com/ninoman/crater/commit/bda01ee0c4f084d9a3c195f1dceab69b181fc866))
* **profile:** placeholder rows under lists that are still growing ([e4024e5](https://github.com/ninoman/crater/commit/e4024e56898b129cc4bc6334f83c0facfb778ed5))
* **profile:** show scan progress on the crate-mates tabs ([2633cdd](https://github.com/ninoman/crater/commit/2633cddc92e24e2292deb32c8ac75350c1c32576))
* **profile:** Twins' latest feed of what top twins just bought ([d42d052](https://github.com/ninoman/crater/commit/d42d052b85ecdf3f85955ff504fb5109c5f7f206))
* quick-read each supporter around their purchase, full scans after (pass 2) ([be50033](https://github.com/ninoman/crater/commit/be50033b77526af47421cb223ae5b4fe3b0264d4))
* raise default daily request budget to 10,000 ([c08441a](https://github.com/ninoman/crater/commit/c08441aa2bc5215eb71eb5c685534ce1b431bc04))
* rank a release's supporters by known overlap before scanning them (pass 0) ([a89c880](https://github.com/ninoman/crater/commit/a89c880c931cafaebcd027ce3fd3b3a96815546f))
* read each supporter's profile first and rank by items in common (pass 1) ([79da696](https://github.com/ninoman/crater/commit/79da6968760e9b52e4a278679cb157f50bd7f3b0))
* **recommendations:** hide artists and labels, heard marks, play through a list ([46da797](https://github.com/ninoman/crater/commit/46da79775f373838e3fe090bb93f71c1fdc3de25))
* **recommend:** boost releases from followed artists and labels, mark followed twins ([1179ecb](https://github.com/ninoman/crater/commit/1179ecbfc08a48484163002768721602b7c860b9))
* recover interrupted database imports on startup and hold syncs during one ([e0cd1a4](https://github.com/ninoman/crater/commit/e0cd1a4b80114fbf0f823d8e80238d419673fa06))
* release script, changelog and release docs (ROADMAP 8.5) ([5282d23](https://github.com/ninoman/crater/commit/5282d23a947e6732211ac752b5928ffabee9fc57))
* **release:** skeleton loader, then live early picks in Also bought ([d15d8ca](https://github.com/ninoman/crater/commit/d15d8ca90d0e82df7bc54b285c20851af086d466))
* **release:** skeleton loader, then live early picks in Also bought ([bef921b](https://github.com/ninoman/crater/commit/bef921bd4ad48e98e4f0c7cd802f3c96be851d79))
* **release:** theme the sidebar from the artist's page colours ([cffbfc6](https://github.com/ninoman/crater/commit/cffbfc6b5af2ed1bf901785fbea9c802020edd16))
* **release:** theme the sidebar from the artist's page colours ([97fd4ae](https://github.com/ninoman/crater/commit/97fd4ae8dc89b4d23b38e27985b642011bf9c837))
* rename the extension from Dighead to Crater ([208c298](https://github.com/ninoman/crater/commit/208c298ccf37a2d06d72a040e9777b995dfe830c))
* rename the extension from Dighead to Crater ([14ac1b8](https://github.com/ninoman/crater/commit/14ac1b8b4741b6e46b4414255521902b5e08d2da))
* replace the =D icon with the Crater C-record logo ([1e1ca47](https://github.com/ninoman/crater/commit/1e1ca47f5371d7c68551e6d92a76ed32e9bfb93b))
* scanner error notices in every view (ROADMAP 7.2) ([7ed3745](https://github.com/ninoman/crater/commit/7ed374539f2a97a3f2f4113b61c8242dd2422e22))
* **scanner:** adaptive request pace, Fast by default ([658c4f4](https://github.com/ninoman/crater/commit/658c4f49f91272642beacd0d416a5b74ab91af55))
* **scanner:** adaptive request pace, Fast by default ([8c73945](https://github.com/ninoman/crater/commit/8c73945c3ac34c1830c10014e460265793df31a9))
* **scanner:** read supporters you follow first in passes 0 and 1 ([7e90aff](https://github.com/ninoman/crater/commit/7e90afff28fb78d931c41fb4ed8f349601232de7))
* **scanner:** scan your releases before follow reads ([7458757](https://github.com/ninoman/crater/commit/745875741202d92e10cabd0bf64321c3099b8c05))
* **scanner:** weekly latest reads of the top lately twins ([61d6fb3](https://github.com/ninoman/crater/commit/61d6fb395fd67e97b4b259729d780cb9918a6ac3))
* **scoring:** follow boost and followed-first order, with repo reads ([e35aea1](https://github.com/ninoman/crater/commit/e35aea127cb45787214905271129f0053f8d85f6))
* **scoring:** ignore compilations in twins, down-weight them as picks ([b66f27b](https://github.com/ninoman/crater/commit/b66f27b518b47bce0f336a2618de8a70843db00b))
* **settings:** plain-language settings with an Advanced section ([e5019ca](https://github.com/ninoman/crater/commit/e5019ca68c4bcfcbb7533f765a3f79979251e92e))
* show Also-bought warm-up progress with same-artist and label picks ([f99fc0e](https://github.com/ninoman/crater/commit/f99fc0ea1110b0fd6088434100a45f2c696b0562))
* sync followings inside your own sync (ROADMAP following tags 6) ([b28c274](https://github.com/ninoman/crater/commit/b28c2748342f36d8a433c5e113f3e69f694615c3))
* tag export and import in popup settings (ROADMAP following tags 12) ([ae5cfd6](https://github.com/ninoman/crater/commit/ae5cfd6a9a2851bd996e7a7f1574fc0416dfc7b8))
* tag wishlist items and filter the wishlist tab by tag ([c8a1351](https://github.com/ninoman/crater/commit/c8a1351b6b8cca7db9487fc8d0eed016c31cbc91))
* tags on a followed account's own page: fan, release and band home (ROADMAP following tags 11) ([6c68f9e](https://github.com/ninoman/crater/commit/6c68f9e68c04f655beea0030056cdcdc14e185de))
* **tags:** tag on heart, and live, faster wishlist and following tabs ([af26574](https://github.com/ninoman/crater/commit/af265746f8cf46f9c87def0c0d38fd234851d815))
* take over the following tab with tags, filters and bulk tagging (ROADMAP following tags 10) ([784ee43](https://github.com/ninoman/crater/commit/784ee43a5e0b7d5ad653e9de7039341fecba62bc))
* **twins:** playable covers of each twin's latest buys ([a960482](https://github.com/ninoman/crater/commit/a9604824d8d6bb89790a611092ef8c141fe5ab0e))
* **twins:** show the lately rank in the profile badge ([647ab0c](https://github.com/ninoman/crater/commit/647ab0c9f4f603055457ee525e4dcbfc32f923ba))
* **twins:** tighter table, column hints, scores out of 100 ([6225976](https://github.com/ninoman/crater/commit/6225976b6bb12278bf348b5b77fa66cd7a281310))
* **twins:** tighter table, column hints, scores out of 100 ([911de6f](https://github.com/ninoman/crater/commit/911de6fa1f0e64d0e16a69904468744a74ccbadd))
* **ui:** add Chip, Checkbox, TagPicker and tag colour tokens (ROADMAP following tags 9) ([b626d6a](https://github.com/ninoman/crater/commit/b626d6a27e4672c0d3cda89c1d37050da2c70e0c))
* weigh taste twins by recent listening mood ([d746abd](https://github.com/ninoman/crater/commit/d746abd8593d0e79bb44989baa6276d78ed9eaa8))
* **wishlist:** show the wishlist as a grid of cards, not rows ([472038d](https://github.com/ninoman/crater/commit/472038d53765bb86f20eb0a184cec62ce40440de))
* **wishlist:** show the wishlist as a grid of cards, not rows ([a4d8c67](https://github.com/ninoman/crater/commit/a4d8c67fc19425474c8cf7ed9705305b102cb920))


### Bug Fixes

* align settings inputs when a field label wraps ([3ff5c34](https://github.com/ninoman/crater/commit/3ff5c3498c239d9b2f22c0ade3fa94195deda7e4))
* **also-bought:** give each track of a compilation its own list ([1331e6a](https://github.com/ninoman/crater/commit/1331e6a2d11f8b2529dc0a6d6a2de56b8339580d))
* **bandcamp:** skip subscriptions instead of rejecting collection pages ([d81d326](https://github.com/ninoman/crater/commit/d81d326dc48fedf077ccefa1ee8ff8e9902bd603))
* **bandcamp:** skip subscriptions instead of rejecting collection pages ([161aeae](https://github.com/ninoman/crater/commit/161aeaed9bbdc6ae697dc81c35877d5ea83ba2f4))
* **db:** keep the worker alive through the v12 upgrade, skip the ownership rewrite ([f0cf541](https://github.com/ninoman/crater/commit/f0cf541a45a203a0173259fdbf4f79780afc85db))
* **eval:** load and hold out on large backups in reasonable time ([735b634](https://github.com/ninoman/crater/commit/735b634e4cd0a3253a502e6c339a47579f6406a9))
* give the logo SVG a title for Biome ([0e28e77](https://github.com/ninoman/crater/commit/0e28e7719e2cbc75a306cebe6bd863bb796a557a))
* hide Bandcamp cards its paging appends to our following list ([468e435](https://github.com/ninoman/crater/commit/468e435a851df7e18e3e072b02c13635db6f8221))
* keep checkbox indicator mounted so ticking a card doesn't shift its row ([d99d552](https://github.com/ninoman/crater/commit/d99d5528d54679cf35aeb9f07effee82946822c2))
* keep only fans sharing a release bought this year on the lately board ([85d94a1](https://github.com/ninoman/crater/commit/85d94a1f72927a03d6fce8c492615fe9042ee4a6))
* make taste-twin common-item counts match the collections ([9ab53a9](https://github.com/ninoman/crater/commit/9ab53a953ae5d4d6adeb72fc8d2df71ee8b1937f))
* match the purchase page on cart_id, not every /download (ROADMAP 2.4) ([e2b53fd](https://github.com/ninoman/crater/commit/e2b53fd90b90c6072b4b643c1a9d5d4f19384375))
* **popup:** keep the settings Save bar pinned to the bottom ([471d5d7](https://github.com/ninoman/crater/commit/471d5d7dfb8f20ddb90c1717f5bf96b04daabca8))
* **profile:** open our tabs on a click anywhere on the tab ([de07cfb](https://github.com/ninoman/crater/commit/de07cfb1a9add6980a31c6cb332d19579ea4a989))
* **profile:** shorten the latest tab label so the tabs fit ([52078f3](https://github.com/ninoman/crater/commit/52078f35e4ad8206d4681ef17a4d08c7fdbe9701))
* **release:** inset the sidebar list toolbar so Hide heard isn't flush to the edge ([09772e0](https://github.com/ninoman/crater/commit/09772e0a962f65e2e6d058b62d4897452d768686))
* **scanner:** stop frozen tabs from stalling the scan loop ([8ff81a2](https://github.com/ninoman/crater/commit/8ff81a24d2e245eef0ef1f28a7a054295054b740))
* stop recommending albums you own a track of ([d1d467e](https://github.com/ninoman/crater/commit/d1d467ea7b19308260fa286942851eeec4d046c5))
* **twins:** keep the trend column on one line ([e7a25ca](https://github.com/ninoman/crater/commit/e7a25ca7019d3cf0ea76b3ae9c3830627064fb58))
* **ui:** stretch the docked player to its container's width ([2b51ce3](https://github.com/ninoman/crater/commit/2b51ce357072a3f5ead08cc43b1a16c36693ed67))
* **ui:** stretch the docked player to its container's width ([aa600b4](https://github.com/ninoman/crater/commit/aa600b453de142e52daf17cccc6ac971514a8098))

## [0.5.0] - 2026-10-25

### Changed

- The wishlist and collection preview plays in a panel docked to the bottom of the window,
  like Bandcamp's own list player.
- **Also bought** on a track page counts the album's buyers and that track's, not buyers of
  the album's other tracks.

### Fixed

- Every track of a compilation showed the same **Also bought** list. Each track now gets its
  own, and more Various Artists releases are recognised as compilations.
- The Hide heard switch in the sidebar is no longer flush against the edge.

## [0.4.0] - 2026-10-24

### Added

- **New from follows**: new releases from the artists and labels you follow, checked weekly,
  with per-account mute and an optional desktop notification.
- Hide a release, or everything by an artist or label, from recommendations. Hidden items are
  listed in the popup, where you can unhide them.
- **Heard** marks: releases you've listened to for 30 seconds get a badge and a dimmed cover,
  and each list can hide them.
- Play a whole list: Play all, next, previous and stop, with K / N / P / Esc.
- CSV export of your wishlist, collection and For you from the popup.

### Changed

- **For you** is one profile tab with three sub-tabs: Picks, Crate mates' latest and New from
  follows.
- The collection tab gets the same card grid and tags as the wishlist.
- Tags on a wishlist item stay after you buy it.

## [0.3.0] - 2026-10-23

### Added

- Heart a release and the tag picker opens right next to the heart. A follow made on an
  account's page is saved at once, so you can tag it there without waiting for a sync.
- "You follow <name>" before an account's tags; on release pages it names the account
  selling the release (a label shows as the label).

### Changed

- The wishlist and following tabs fill in while your sync runs, instead of after it.
  Followings now sync before your collection.
- Big wishlists and follow lists open much faster: cards load as you scroll, and reloads
  only redraw what changed.

### Fixed

- The select box on wishlist cards no longer sits on a white plate.

## [0.2.0] - 2026-10-23

### Added

- **Following tags**: tag the fans, artists and labels you follow, filter and bulk-tag them
  on the following tab, see tags on their own pages, and export or import your tags.
- Tags on wishlist items, with a tag filter on the wishlist tab.
- **For you** gets *Fresh* (crate mates' recent buys) and *Deep cuts* modes, with a reason
  line on each pick and a boost for artists and labels you follow.
- **Crate mates' latest** feed on your profile, with playable covers of their newest buys.
- Badges next to release links across Bandcamp: owned, wishlisted, or how many crate mates
  own it.
- Previews play in our own player with a seek bar, straight from the cover.
- Also bought shows a skeleton while loading, then early picks as the scan finds them, and
  takes its colours from the artist's page.
- Full database export and import in settings (gzipped, all-or-nothing, resumes if
  interrupted).
- Plain-language settings with an Advanced section.
- The =D logo as the extension icon.

### Changed

- The fan leaderboard is now called **Crate mates**, everywhere in the extension. Your
  leaderboard, settings and backups carry over.
- Smarter scanning: supporters are ranked by known overlap and read in passes, so Also bought
  fills in much faster. The default daily request budget is now 10,000.
- Crate mates scores are out of 100, weighted toward recent buys, and ignore compilations.
- Much smaller database on disk.

### Fixed

- No more recommendations for albums you already own a track of.
- Purchase detection matches the real purchase page only.
- Assorted layout fixes on the profile tabs, following cards and settings.

## [0.1.0] - 2026-10-20

First build: the MVP (ROADMAP phases 0 to 6) plus hardening.

### Added

- Syncs your own collection and wishlist, incrementally, into a local IndexedDB database.
- Polite background scanner for release supporters and fan collections: one request at a
  time, randomised delay, backoff on 429/5xx, daily request budget, survives service-worker
  suspension.
- **Also bought** sidebar on release pages, ranked by weighted co-ownership with a lift cap,
  a small-release fallback (same label and artist), preview, wishlist and hide.
- **Crate mates** tab on your profile: fans whose collections overlap most with yours,
  with a label-cluster penalty, sort and filter, plus a "your #N crate mate" badge on other fans'
  profiles.
- **For you** tab on your profile: recommendations from your top crate mates' collections, with a
  per-artist diversity rule.
- Popup with sync and scan status, queue pause and resume, settings for pace, caps and
  thresholds, and "Clear all data".
- Fixture refresh script to detect Bandcamp format changes (`npm run fixtures:refresh`).
