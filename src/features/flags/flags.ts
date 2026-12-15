import { z } from 'zod';

/** Eine Zeile aus `feature_flags`: Schalter, die im Admin-Bereich des Webs gepflegt werden. */
export interface FeatureFlag {
  key: string;
  enabled: boolean;
  /** Leer: für alle Nutzer. Sonst nur für Mitglieder einer der Gruppen (Admins immer). */
  groups: string[];
  /** Übergeordneter Schalter: Ist er aus, ist auch dieser aus. */
  parent: string | null;
}

/** Profilangaben, nach denen die Gruppen entschieden werden. */
export interface FlagUser {
  role: string | null;
  subscriptionStatus: string | null;
  trialEndsAt: string | null;
  accountType: string | null;
  isBeta: boolean;
}

export const FEATURE_FLAG_COLUMNS = 'feature_key, is_enabled, allowed_groups, parent_feature_key';
export const FLAG_USER_COLUMNS = 'role, subscription_status, trial_ends_at, account_type, is_beta';

const flagSchema = z.object({
  feature_key: z.string(),
  is_enabled: z.boolean(),
  allowed_groups: z.array(z.string()).nullish(),
  parent_feature_key: z.string().nullish(),
});

export function mapFlagRows(rows: unknown[]): FeatureFlag[] {
  return rows.flatMap((row) => {
    const parsed = flagSchema.safeParse(row);
    if (!parsed.success) return [];
    const flag = parsed.data;
    return [{ key: flag.feature_key, enabled: flag.is_enabled, groups: flag.allowed_groups ?? [], parent: flag.parent_feature_key ?? null }];
  });
}

const userSchema = z.object({
  role: z.string().nullish(),
  subscription_status: z.string().nullish(),
  trial_ends_at: z.string().nullish(),
  account_type: z.string().nullish(),
  is_beta: z.boolean().nullish(),
});

export function mapFlagUser(row: unknown): FlagUser | null {
  const parsed = userSchema.safeParse(row);
  if (!parsed.success) return null;
  const user = parsed.data;
  return {
    role: user.role ?? null,
    subscriptionStatus: user.subscription_status ?? null,
    trialEndsAt: user.trial_ends_at ?? null,
    accountType: user.account_type ?? null,
    isBeta: user.is_beta ?? false,
  };
}

/** Trailblazer: bezahltes Abo oder laufende Testphase (gleiche Regel wie `isTrailblazer` im Web). */
export function isTrailblazer(user: FlagUser, now: Date): boolean {
  if (user.subscriptionStatus === 'active') return true;
  if (user.subscriptionStatus === 'trial' && user.trialEndsAt) return new Date(user.trialEndsAt) > now;
  return false;
}

function belongsToGroup(group: string, user: FlagUser, now: Date): boolean {
  switch (group) {
    case 'all':
      return true;
    case 'admins':
      return user.role === 'admin';
    case 'trailblazer':
      return isTrailblazer(user, now);
    case 'beta':
      return user.isBeta;
    case 'vip':
      return user.accountType === 'vip';
    case 'merchant':
      return user.accountType === 'merchant';
    default:
      return false;
  }
}

function checkFlag(flag: FeatureFlag, user: FlagUser | null, flags: ReadonlyMap<string, FeatureFlag>, visited: Set<string>, now: Date): boolean {
  if (visited.has(flag.key)) return false;
  visited.add(flag.key);

  if (!flag.enabled) return false;

  if (flag.parent) {
    const parent = flags.get(flag.parent);
    if (!parent || !checkFlag(parent, user, flags, visited, now)) return false;
  }

  if (flag.groups.length === 0) return true;
  if (!user) return flag.groups.includes('all');
  if (user.role === 'admin') return true;
  return flag.groups.some((group) => belongsToGroup(group, user, now));
}

/**
 * Wertet alle Schalter für einen Nutzer aus, mit derselben Rangfolge wie die Web-App
 * (`lib/feature-flags/evaluate.ts`): persönliche Überschreibung, globaler Schalter, übergeordneter Schalter, Gruppe.
 * Unbekannte Schlüssel gelten als aus.
 */
export function evaluateFlags(
  flags: readonly FeatureFlag[],
  overrides: ReadonlyMap<string, boolean>,
  user: FlagUser | null,
  now: Date = new Date(),
): Record<string, boolean> {
  const byKey = new Map(flags.map((flag) => [flag.key, flag]));
  const result: Record<string, boolean> = {};
  for (const flag of flags) {
    const override = overrides.get(flag.key);
    result[flag.key] = override !== undefined ? override : checkFlag(flag, user, byKey, new Set(), now);
  }
  return result;
}
