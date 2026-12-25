/** Which Crater list a wishlist or cart change was made from (decisions §28, §44). */
export type ListActionSource =
  | 'also-bought'
  | 'for-you'
  | 'crate-mates'
  | 'follows'
  | 'stack'
  | 'profile-list'
  | 'fan-page'
  | 'release-page'
  | 'artist'
  | 'label';
