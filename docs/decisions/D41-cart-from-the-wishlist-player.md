# D41. Cart from the wishlist player

Decided 2026-12-04. Maintainer: "can we have add to card from this player (with in cart state as well)? it will be really good for going through your whishlist".

The player docked over the wishlist grid (`NowPlaying` + `ReleasePreview` in `ItemListView`) gets the cart button of [D28](D28-wishlist-and-cart-from-recommendations.md), with its in-cart state: the playing track, or the release when it has one track. No heart: everything on the wishlist is already hearted. The collection's player gets neither (you own it). No new cart logic: `useCartLines`, `PlayerActions`, `CartButton`. Like every list, the button starts out of the cart (D28); it shows *in cart* after you add.
