// Euros per unit of each currency Bandcamp sells in, rounded yearly averages. Wrapped only says
// "about", so a rough rate is enough to add currencies up (research wrapped-content §1a).
// shortcut: one table for every year; refresh it each December before Wrapped ships.

export const RATES: Readonly<Record<string, number>> = {
  EUR: 1,
  USD: 0.9,
  GBP: 1.18,
  CAD: 0.65,
  AUD: 0.59,
  NZD: 0.54,
  JPY: 0.006,
  CHF: 1.06,
  SEK: 0.088,
  NOK: 0.086,
  DKK: 0.134,
  CZK: 0.04,
  PLN: 0.234,
  HUF: 0.0025,
  ILS: 0.25,
  MXN: 0.048,
  SGD: 0.68,
  HKD: 0.115,
};
