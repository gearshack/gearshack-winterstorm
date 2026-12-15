import { evaluateFlags, isTrailblazer, mapFlagRows, mapFlagUser, type FeatureFlag, type FlagUser } from '../flags';

const now = new Date('2026-12-15T12:00:00Z');

const user = (overrides: Partial<FlagUser> = {}): FlagUser => ({
  role: 'user',
  subscriptionStatus: 'free',
  trialEndsAt: null,
  accountType: 'standard',
  isBeta: false,
  ...overrides,
});

const flag = (key: string, overrides: Partial<FeatureFlag> = {}): FeatureFlag => ({ key, enabled: true, groups: [], parent: null, ...overrides });

const evaluate = (flags: FeatureFlag[], who: FlagUser | null, overrides: [string, boolean][] = []) =>
  evaluateFlags(flags, new Map(overrides), who, now);

describe('mapFlagRows / mapFlagUser', () => {
  it('liest Schalter und überspringt unlesbare Zeilen', () => {
    expect(
      mapFlagRows([
        { feature_key: 'community', is_enabled: true, allowed_groups: ['admins'], parent_feature_key: null },
        { feature_key: 'messaging', is_enabled: false },
        { kaputt: true },
      ]),
    ).toEqual([
      { key: 'community', enabled: true, groups: ['admins'], parent: null },
      { key: 'messaging', enabled: false, groups: [], parent: null },
    ]);
  });

  it('liest das Profil mit Standardwerten', () => {
    expect(mapFlagUser({ role: 'admin', is_beta: true })).toEqual({ role: 'admin', subscriptionStatus: null, trialEndsAt: null, accountType: null, isBeta: true });
    expect(mapFlagUser('kaputt')).toBeNull();
  });
});

describe('isTrailblazer', () => {
  it('erkennt bezahltes Abo und laufende Testphase, aber keine abgelaufene', () => {
    expect(isTrailblazer(user({ subscriptionStatus: 'active' }), now)).toBe(true);
    expect(isTrailblazer(user({ subscriptionStatus: 'trial', trialEndsAt: '2026-12-20T00:00:00Z' }), now)).toBe(true);
    expect(isTrailblazer(user({ subscriptionStatus: 'trial', trialEndsAt: '2026-12-01T00:00:00Z' }), now)).toBe(false);
    expect(isTrailblazer(user({ subscriptionStatus: 'trial', trialEndsAt: null }), now)).toBe(false);
    expect(isTrailblazer(user(), now)).toBe(false);
  });
});

describe('evaluateFlags', () => {
  it('lässt einen eingeschalteten Schalter ohne Gruppen für alle zu', () => {
    expect(evaluate([flag('wiki')], user()).wiki).toBe(true);
    expect(evaluate([flag('wiki')], null).wiki).toBe(true);
  });

  it('hält einen ausgeschalteten Schalter für alle aus, auch für Admins', () => {
    expect(evaluate([flag('trip_reports', { enabled: false })], user({ role: 'admin' })).trip_reports).toBe(false);
  });

  it('beschränkt auf Gruppen, Admins dürfen immer', () => {
    const flags = [flag('lab', { groups: ['beta', 'vip'] })];
    expect(evaluate(flags, user()).lab).toBe(false);
    expect(evaluate(flags, user({ isBeta: true })).lab).toBe(true);
    expect(evaluate(flags, user({ accountType: 'vip' })).lab).toBe(true);
    expect(evaluate(flags, user({ accountType: 'merchant' })).lab).toBe(false);
    expect(evaluate(flags, user({ role: 'admin' })).lab).toBe(true);
  });

  it('prüft die Trailblazer-Gruppe über das Abo', () => {
    const flags = [flag('ai', { groups: ['trailblazer', 'admins'] })];
    expect(evaluate(flags, user()).ai).toBe(false);
    expect(evaluate(flags, user({ subscriptionStatus: 'active' })).ai).toBe(true);
  });

  it('lässt ohne Profil nur die Gruppe "all" zu', () => {
    expect(evaluate([flag('a', { groups: ['all'] }), flag('b', { groups: ['beta'] })], null)).toEqual({ a: true, b: false });
  });

  it('folgt dem übergeordneten Schalter', () => {
    const flags = [flag('community', { groups: ['admins'] }), flag('community_wiki', { parent: 'community' })];
    expect(evaluate(flags, user())).toEqual({ community: false, community_wiki: false });
    expect(evaluate(flags, user({ role: 'admin' }))).toEqual({ community: true, community_wiki: true });
  });

  it('schaltet ab, wenn der übergeordnete Schalter fehlt oder ein Kreis entsteht', () => {
    expect(evaluate([flag('child', { parent: 'weg' })], user()).child).toBe(false);
    expect(evaluate([flag('a', { parent: 'b' }), flag('b', { parent: 'a' })], user())).toEqual({ a: false, b: false });
  });

  it('lässt eine persönliche Überschreibung vor allem anderen gelten', () => {
    const flags = [flag('trip_reports', { enabled: false }), flag('lab', { groups: ['beta'] })];
    expect(evaluate(flags, user(), [['trip_reports', true], ['lab', false]])).toEqual({ trip_reports: true, lab: false });
  });
});
