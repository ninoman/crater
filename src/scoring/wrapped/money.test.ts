import { describe, expect, it } from 'vitest';
import { backed, moneyView } from './money';
import { context, item, on, pacificNoon, purchase, shown, YEAR } from './wrapped.testdata';

describe('backed', () => {
  const album = item({
    itemKey: 'a1',
    artist: 'Kode9',
    bandId: 10,
    label: { id: 7, name: 'Hyperdub' },
  });
  const selfRelease = item({ itemKey: 'a2', artist: 'Solo', bandId: 20 });
  const input = {
    buys: [album, selfRelease],
    purchases: [
      purchase({ itemKey: 'a1', paid: 20, sellerBandId: 7, sellerName: 'Hyperdub' }),
      // A Bandcamp Friday: about 95 % reaches them.
      purchase({
        itemKey: 'a2',
        paid: 10,
        sellerBandId: 20,
        sellerName: 'Solo',
        paidAt: pacificNoon(4, 1),
      }),
      purchase({ itemKey: 'a2', paid: 10, currency: 'USD', sellerBandId: 20, sellerName: 'Solo' }),
      purchase({ kind: 'gift-card', paid: 50 }),
      purchase({ itemKey: 'a1', paid: 99, refunded: 99 }),
      purchase({ itemKey: 'a1', paid: 99, paidAt: on(5, 1, YEAR - 1) }),
    ],
  };

  it('sums what you spent and about what reached them, in your main currency', () => {
    const slide = shown(backed(context(input)));
    expect(slide.spent).toEqual({ amount: 39, currency: 'EUR' });
    expect(slide.reached.amount).toBeCloseTo(20 * 0.82 + 10 * 0.95 + 9 * 0.82, 2);
    expect(slide.byCurrency).toHaveLength(2);
    expect(slide.giftCards).toEqual({ amount: 50, currency: 'EUR' });
    expect(slide.fridays).toEqual({ amount: 10, currency: 'EUR' });
    expect(slide.mostBacked).toMatchObject({ name: 'Solo', bandId: 20, releases: 2, tracks: 0 });
    expect(slide.artistsBacked).toBe(2);
    expect(slide.labelsBacked).toBe(1);
    expect(slide.selfReleased).toBe(1);
    expect(slide.candidates[0]).toBe(album);
  });

  it('leaves out a currency it has no rate for', () => {
    const view = moneyView(
      context({
        purchases: [purchase(), purchase({ currency: 'XYZ' }), purchase({ currency: 'XYZ' })],
      }),
    );
    expect(view?.currency).toBe('XYZ');
    expect(view?.purchases.map((p) => p.currency)).toEqual(['XYZ', 'XYZ']);
  });

  it('is hidden without purchases this year', () => {
    expect(backed(context({ buys: [album] })).hidden).toBe(true);
  });
});
