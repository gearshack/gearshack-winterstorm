import { applyPrivacyChanges, mapPrivacyRow, MESSAGING_PRIVACY } from '../privacy';

describe('mapPrivacyRow', () => {
  it('liest die Werte', () => {
    expect(mapPrivacyRow({ messaging_privacy: 'friends_only', discoverable: false })).toEqual({ messagingPrivacy: 'friends_only', discoverable: false });
    for (const value of MESSAGING_PRIVACY) expect(mapPrivacyRow({ messaging_privacy: value, discoverable: true })?.messagingPrivacy).toBe(value);
  });

  it('nimmt bei leeren oder unbekannten Werten die Standardwerte der Datenbank', () => {
    expect(mapPrivacyRow({ messaging_privacy: null, discoverable: null })).toEqual({ messagingPrivacy: 'everyone', discoverable: true });
    expect(mapPrivacyRow({ messaging_privacy: 'vielleicht' })).toEqual({ messagingPrivacy: 'everyone', discoverable: true });
  });

  it('liefert bei Unbrauchbarem nichts', () => {
    expect(mapPrivacyRow(null)).toBeNull();
    expect(mapPrivacyRow({ discoverable: 'ja' })).toBeNull();
  });
});

describe('applyPrivacyChanges', () => {
  const base = { messagingPrivacy: 'everyone', discoverable: true } as const;

  it('wendet nur die genannten Felder an', () => {
    expect(applyPrivacyChanges(base, { discoverable: false })).toEqual({ messagingPrivacy: 'everyone', discoverable: false });
    expect(applyPrivacyChanges(base, { messaging_privacy: 'nobody' })).toEqual({ messagingPrivacy: 'nobody', discoverable: true });
    expect(applyPrivacyChanges(base, {})).toEqual(base);
  });
});
