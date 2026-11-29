// Public half of the dev signing key, so every worktree's unpacked build gets the same
// extension ID and keeps its IndexedDB. Dev builds only: the store assigns the release ID.
// The private key stays outside the repo (~/.config/crater/dev-key.pem) and isn't needed to build.
// Extension ID: gdjifgkhimjnmlpbbinaheklhhdmmdla
export const DEV_KEY =
  'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAudyOjt+38TX1zczuqATmYNR7y5CQ0i36zs5J8VXf2vLhRWSGWjh7xoR5anzq4eYC8SBidomfx+brYgazgt3SdV5qtbnKwn5jOuAUGMmM8rf3BV6PjD/QdXYzmhcUTBC12F32oHi+wiGJFZKU+GKQ8fBC7ywQ2TXWs69FCE64Hc+SIHCeelTQ4MsSeoGcp8PVWNBr17pVlKRw/gQ6/h0fHnVVd9CvCiiHrJ0IdNRr2l5PO5cqa/m3xa5nS2pDvMNFJCH/2v2h+W+xgxwg07Dea96csUT87WsO+aKCJ4LiIJWHS7SWtU04XHFVWwZY5DscR189JWDbaNXVFIesEWcPfwIDAQAB';
