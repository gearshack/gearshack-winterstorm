import { planOf } from '../plan';

const NOW = new Date('2026-12-15T12:00:00Z');

describe('planOf', () => {
  it('erkennt ein bezahltes Abo als Trailblazer', () => {
    expect(planOf({ subscriptionStatus: 'active', trialEndsAt: null }, NOW)).toBe('trailblazer');
  });

  it('zählt eine laufende Testphase, nicht aber eine abgelaufene oder eine ohne Enddatum', () => {
    expect(planOf({ subscriptionStatus: 'trial', trialEndsAt: '2027-01-13T16:38:52Z' }, NOW)).toBe('trial');
    expect(planOf({ subscriptionStatus: 'trial', trialEndsAt: '2026-08-23T09:18:59Z' }, NOW)).toBe('free');
    expect(planOf({ subscriptionStatus: 'trial', trialEndsAt: null }, NOW)).toBe('free');
  });

  it('behandelt alles andere als kostenlos', () => {
    for (const status of ['free', 'canceled', 'past_due', '']) {
      expect(planOf({ subscriptionStatus: status, trialEndsAt: null }, NOW)).toBe('free');
    }
  });
});
