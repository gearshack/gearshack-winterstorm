import { z } from 'zod';

/** Wie viele VIP-Profile das Verzeichnis höchstens lädt (so viel erlaubt auch das Web je Anfrage). */
export const VIP_LIMIT = 50;

/** Spalten von `vip_accounts` samt Zahl der Follower (die Zähler der Tabelle `vip_follows` sind für alle lesbar). */
export const VIP_COLUMNS = 'id, name, slug, bio, avatar_url, social_links, status, is_featured, claimed_by_user_id, featured_video_urls, follower_count:vip_follows(count)';

/** Spalten der VIP-Packlisten in der Liste (ohne Einträge; die liest erst die Detailansicht). */
export const VIP_LOADOUT_COLUMNS = 'id, name, description, activity_types, seasons, source_attribution, created_at, updated_at';

export const SOCIAL_KEYS = ['website', 'youtube', 'instagram', 'twitter'] as const;
export type SocialKey = (typeof SOCIAL_KEYS)[number];

export interface SocialLink {
  key: SocialKey;
  url: string;
}

export interface VipVideo {
  /** Adresse des Videos wie gespeichert. */
  url: string;
  /** YouTube-Kennung (11 Zeichen). */
  id: string;
  thumbnail: string;
  /** Adresse zum Öffnen im Browserfenster. */
  watchUrl: string;
}

export interface Vip {
  id: string;
  name: string;
  slug: string;
  bio: string;
  avatar: string | null;
  socialLinks: SocialLink[];
  /** `claimed`: vom VIP selbst bestätigt und gepflegt; `curated`: von der Community gepflegt. */
  status: 'curated' | 'claimed';
  featured: boolean;
  /** Konto des VIP, dem die Packlisten gehören; null bei kuratierten Profilen (sie haben keine Packlisten). */
  claimedByUserId: string | null;
  videos: VipVideo[];
  followerCount: number;
}

export interface VipLoadoutSummary {
  id: string;
  name: string;
  description: string | null;
  activityTypes: string[];
  seasons: string[];
  /** Quelle der Packliste (Video oder Beitrag), nur wenn die Adresse gültig ist. */
  sourceUrl: string | null;
  updatedAt: string;
}

/** Nur Web-Adressen werden verlinkt (kein `javascript:`, `file:` oder Ähnliches); Leeres ergibt null. */
export function safeWebUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const url = value.trim();
  return /^https?:\/\/[^\s/$.?#][^\s]*$/i.test(url) ? url : null;
}

const YOUTUBE_PATTERNS = [/(?:youtube\.com\/watch\?(?:[^#\s]*&)?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/, /youtube\.com\/(?:embed|v|shorts)\/([a-zA-Z0-9_-]{11})/];

/** YouTube-Kennung aus den gängigen Adressformen, sonst null. */
export function youtubeId(url: string): string | null {
  for (const pattern of YOUTUBE_PATTERNS) {
    const match = pattern.exec(url);
    if (match) return match[1];
  }
  return null;
}

/** Wandelt die gespeicherten Video-Adressen in Karten mit Vorschaubild; ungültige und doppelte fallen weg. */
export function mapVideos(urls: unknown, max = 6): VipVideo[] {
  if (!Array.isArray(urls)) return [];
  const seen = new Set<string>();
  const videos: VipVideo[] = [];
  for (const raw of urls) {
    const url = safeWebUrl(raw);
    const id = url ? youtubeId(url) : null;
    if (!url || !id || seen.has(id)) continue;
    seen.add(id);
    videos.push({ url, id, thumbnail: `https://img.youtube.com/vi/${id}/mqdefault.jpg`, watchUrl: `https://www.youtube.com/watch?v=${id}` });
    if (videos.length >= max) break;
  }
  return videos;
}

/** Verlinkbare Auftritte in fester Reihenfolge; leere und ungültige Adressen fallen weg. */
export function mapSocialLinks(value: unknown): SocialLink[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
  const record = value as Record<string, unknown>;
  return SOCIAL_KEYS.flatMap((key): SocialLink[] => {
    const url = safeWebUrl(record[key]);
    return url ? [{ key, url }] : [];
  });
}

const followerSchema = z.array(z.object({ count: z.number() })).nullish();

const vipSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  bio: z.string().nullish(),
  avatar_url: z.string().nullish(),
  social_links: z.unknown(),
  status: z.string().nullish(),
  is_featured: z.boolean().nullish(),
  claimed_by_user_id: z.string().nullish(),
  featured_video_urls: z.unknown(),
  follower_count: followerSchema.catch(null),
});

/** Wandelt Zeilen aus `vip_accounts` um; unlesbare Zeilen fallen weg, die Reihenfolge bleibt. */
export function mapVipRows(rows: unknown): Vip[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row): Vip[] => {
    const parsed = vipSchema.safeParse(row);
    if (!parsed.success) return [];
    const r = parsed.data;
    return [
      {
        id: r.id,
        name: r.name,
        slug: r.slug,
        bio: r.bio?.trim() ?? '',
        avatar: safeWebUrl(r.avatar_url),
        socialLinks: mapSocialLinks(r.social_links),
        status: r.status === 'claimed' ? 'claimed' : 'curated',
        featured: r.is_featured ?? false,
        claimedByUserId: r.claimed_by_user_id ?? null,
        videos: mapVideos(r.featured_video_urls),
        followerCount: r.follower_count?.[0]?.count ?? 0,
      },
    ];
  });
}

const attributionSchema = z.object({ url: z.unknown() }).nullish().catch(null);

const loadoutSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullish(),
  activity_types: z.array(z.string()).nullish().catch(null),
  seasons: z.array(z.string()).nullish().catch(null),
  source_attribution: attributionSchema,
  updated_at: z.string().nullish(),
});

/** Quelladresse einer Packliste aus `source_attribution` (`{ type, url, checkedAt }`). */
export function sourceUrlOf(attribution: unknown): string | null {
  const parsed = attributionSchema.parse(attribution);
  return safeWebUrl(parsed?.url);
}

export function mapVipLoadoutRows(rows: unknown): VipLoadoutSummary[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row): VipLoadoutSummary[] => {
    const parsed = loadoutSchema.safeParse(row);
    if (!parsed.success) return [];
    const r = parsed.data;
    return [
      {
        id: r.id,
        name: r.name,
        description: r.description?.trim() || null,
        activityTypes: r.activity_types ?? [],
        seasons: r.seasons ?? [],
        sourceUrl: sourceUrlOf(r.source_attribution),
        updatedAt: r.updated_at ?? '',
      },
    ];
  });
}

/**
 * Suchbegriff für `ilike`: Sonderzeichen, die das Muster oder die Filtersprache von PostgREST verändern würden, fallen weg
 * oder werden entschärft (wie `sanitizeILikePattern` im Web). Höchstens 100 Zeichen.
 */
export function sanitizeSearch(term: string): string {
  return term
    .slice(0, 100)
    .replace(/\\/g, '\\\\')
    .replace(/%/g, '\\%')
    .replace(/_/g, '\\_')
    .replace(/[,()]/g, '')
    .replace(/\./g, ' ')
    .trim();
}

/** Kennung eines Slugs: nur Kleinbuchstaben, Ziffern und Bindestriche (wie im Web). */
export function isValidSlug(slug: string | undefined): slug is string {
  return typeof slug === 'string' && /^[a-z0-9-]{2,100}$/.test(slug);
}
