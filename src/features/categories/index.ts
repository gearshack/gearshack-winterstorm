import { z } from 'zod';

const rowSchema = z.object({
  id: z.string(),
  parent_id: z.string().nullish(),
  level: z.number(),
  label: z.string(),
  slug: z.string(),
  sort_order: z.number().catch(0),
  i18n: z.record(z.string(), z.string()).nullish().catch(null),
});

export interface Category {
  id: string;
  parentId: string | null;
  level: 1 | 2 | 3;
  label: string;
  slug: string;
  sortOrder: number;
  names: Record<string, string>;
}

export interface CategoryIndex {
  byId: Map<string, Category>;
  children: Map<string | null, Category[]>;
}

export const CATEGORY_COLUMNS = 'id, parent_id, level, label, slug, sort_order, i18n';

export function parseCategories(rows: unknown[]): Category[] {
  const result: Category[] = [];
  for (const row of rows) {
    const parsed = rowSchema.safeParse(row);
    if (!parsed.success || ![1, 2, 3].includes(parsed.data.level)) continue;
    const c = parsed.data;
    result.push({
      id: c.id,
      parentId: c.parent_id ?? null,
      level: c.level as 1 | 2 | 3,
      label: c.label,
      slug: c.slug,
      sortOrder: c.sort_order,
      names: c.i18n ?? {},
    });
  }
  return result;
}

export function buildCategoryIndex(categories: Category[]): CategoryIndex {
  const byId = new Map<string, Category>();
  const children = new Map<string | null, Category[]>();
  for (const category of categories) {
    byId.set(category.id, category);
    const list = children.get(category.parentId) ?? [];
    list.push(category);
    children.set(category.parentId, list);
  }
  return { byId, children };
}

/** Anzeigename in der Sprache des Nutzers: i18n-Eintrag, sonst Englisch, sonst das Label. */
export function categoryName(category: Category, locale: string): string {
  return category.names[locale] ?? category.names.en ?? category.label;
}

/** Kinder einer Kategorie (null = oberste Ebene), nach Sortierung und Name. */
export function childrenOf(index: CategoryIndex, parentId: string | null, locale: string): Category[] {
  return [...(index.children.get(parentId) ?? [])].sort(
    (a, b) => a.sortOrder - b.sortOrder || categoryName(a, locale).localeCompare(categoryName(b, locale), locale),
  );
}

/** Pfad von der obersten Ebene bis zur Kategorie. Bricht bei kaputten oder zyklischen Verweisen ab. */
export function categoryPath(index: CategoryIndex, id: string | null | undefined): Category[] {
  const path: Category[] = [];
  const seen = new Set<string>();
  let current = id ? index.byId.get(id) : undefined;
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    path.unshift(current);
    current = current.parentId ? index.byId.get(current.parentId) : undefined;
  }
  return path;
}

/** "Zelte › 3-Jahreszeiten-Zelte" für eine Kategorie. */
export function categoryBreadcrumb(index: CategoryIndex, id: string | null | undefined, locale: string): string {
  return categoryPath(index, id)
    .map((category) => categoryName(category, locale))
    .join(' › ');
}

/** Die für Gruppen und Filter maßgebliche Hauptkategorie (Ebene 1) eines Teils. */
export function topCategoryId(
  index: CategoryIndex,
  ids: { productTypeId: string | null; subcategoryId: string | null; categoryId: string | null },
): string | null {
  for (const id of [ids.productTypeId, ids.subcategoryId, ids.categoryId]) {
    const path = categoryPath(index, id);
    if (path.length > 0) return path[0].id;
  }
  return null;
}

function normalize(text: string): string {
  return text
    .toLocaleLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
}

export interface CategorySearchHit {
  category: Category;
  breadcrumb: string;
}

/**
 * Sucht in Ebene 2 und 3 (nur dort lassen sich Teile einordnen) nach Name oder Pfad.
 * Treffer im Namen stehen vor Treffern im übrigen Pfad.
 */
export function searchCategories(index: CategoryIndex, query: string, locale: string, limit = 40): CategorySearchHit[] {
  const needle = normalize(query.trim());
  if (!needle) return [];
  const nameHits: CategorySearchHit[] = [];
  const pathHits: CategorySearchHit[] = [];
  for (const category of index.byId.values()) {
    if (category.level === 1) continue;
    const breadcrumb = categoryBreadcrumb(index, category.id, locale);
    if (normalize(categoryName(category, locale)).includes(needle)) nameHits.push({ category, breadcrumb });
    else if (normalize(breadcrumb).includes(needle)) pathHits.push({ category, breadcrumb });
  }
  const byBreadcrumb = (a: CategorySearchHit, b: CategorySearchHit) => a.breadcrumb.localeCompare(b.breadcrumb, locale);
  return [...nameHits.sort(byBreadcrumb), ...pathHits.sort(byBreadcrumb)].slice(0, limit);
}

/** Ordnet eine gewählte Kategorie den drei Spalten von gear_items zu (category_id, subcategory_id, product_type_id). */
export function classificationFor(
  index: CategoryIndex,
  id: string,
): { categoryId: string | null; subcategoryId: string | null; productTypeId: string | null } {
  const path = categoryPath(index, id);
  return {
    categoryId: path[0]?.id ?? null,
    subcategoryId: path[1]?.id ?? null,
    productTypeId: path[2]?.id ?? null,
  };
}
