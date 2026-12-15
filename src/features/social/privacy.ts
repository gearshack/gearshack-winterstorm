import { z } from 'zod';

/** Wer einem Nachrichten schreiben darf (Enum `messaging_privacy` der Datenbank). */
export const MESSAGING_PRIVACY = ['everyone', 'friends_only', 'nobody'] as const;
export type MessagingPrivacy = (typeof MESSAGING_PRIVACY)[number];

export interface PrivacySettings {
  messagingPrivacy: MessagingPrivacy;
  /** Ob man in der Suche nach Mitgliedern auftaucht. */
  discoverable: boolean;
}

export const PRIVACY_COLUMNS = 'messaging_privacy, discoverable';

/** Spaltennamen der Datenbank für Änderungen. */
export type PrivacyChanges = { messaging_privacy?: MessagingPrivacy; discoverable?: boolean };

const schema = z.object({ messaging_privacy: z.string().nullish(), discoverable: z.boolean().nullish() });

/** Standardwerte der Datenbank, wenn eine Spalte leer ist: alle dürfen schreiben, man ist auffindbar. */
export function mapPrivacyRow(row: unknown): PrivacySettings | null {
  const parsed = schema.safeParse(row);
  if (!parsed.success) return null;
  const privacy = MESSAGING_PRIVACY.find((value) => value === parsed.data.messaging_privacy) ?? 'everyone';
  return { messagingPrivacy: privacy, discoverable: parsed.data.discoverable ?? true };
}

export function applyPrivacyChanges(settings: PrivacySettings, changes: PrivacyChanges): PrivacySettings {
  return {
    messagingPrivacy: changes.messaging_privacy ?? settings.messagingPrivacy,
    discoverable: changes.discoverable ?? settings.discoverable,
  };
}
