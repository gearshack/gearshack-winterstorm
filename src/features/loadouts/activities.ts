import { z } from 'zod';

export const ACTIVITY_TYPE_COLUMNS = 'slug, name_en, name_de, display_order';

/** Aktivitäten, die in der App übersetzt vorliegen (`loadouts.activities.<slug>`). Weitere kommen mit dem englischen/deutschen Namen aus der Datenbank. */
export const KNOWN_ACTIVITY_SLUGS = [
  'hiking',
  'camping',
  'climbing',
  'packrafting',
  'skiing',
  'backpacking',
  'snowshoing',
  'bikepacking',
  'trail_running',
  'fishing',
  'mountaineering',
] as const;
export type KnownActivitySlug = (typeof KNOWN_ACTIVITY_SLUGS)[number];

export interface ActivityType {
  slug: string;
  nameEn: string;
  nameDe: string;
  displayOrder: number;
}

const rowSchema = z.object({
  slug: z.string(),
  name_en: z.string().catch(''),
  name_de: z.string().catch(''),
  display_order: z.number().catch(0),
});

export function parseActivityTypes(rows: unknown[]): ActivityType[] {
  return rows
    .flatMap((row) => {
      const parsed = rowSchema.safeParse(row);
      if (!parsed.success) return [];
      const { slug, name_en, name_de, display_order } = parsed.data;
      return [{ slug, nameEn: name_en || slug, nameDe: name_de || name_en || slug, displayOrder: display_order }];
    })
    .sort((a, b) => a.displayOrder - b.displayOrder);
}

export function isKnownActivitySlug(slug: string): slug is KnownActivitySlug {
  return (KNOWN_ACTIVITY_SLUGS as readonly string[]).includes(slug);
}

/** Name einer Aktivität, die nicht in den Übersetzungen steht: Deutsch für Deutsch, sonst Englisch, sonst der Slug. */
export function fallbackActivityName(slug: string, types: readonly ActivityType[], locale: string): string {
  const type = types.find((candidate) => candidate.slug === slug);
  if (!type) return slug.replace(/_/g, ' ');
  return locale.startsWith('de') ? type.nameDe : type.nameEn;
}
