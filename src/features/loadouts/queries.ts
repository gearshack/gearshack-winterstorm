import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useUserId } from '@/features/auth/use-user-id';
import { useGearItems } from '@/features/inventory/queries';
import { supabase } from '@/lib/supabase/client';

import { ACTIVITY_TYPE_COLUMNS, parseActivityTypes, type ActivityType } from './activities';
import {
  LOADOUT_ITEM_COLUMNS,
  LOADOUT_SELECT,
  mapLoadoutItemRows,
  mapLoadoutRow,
  mapLoadoutRows,
  toLoadoutItemRow,
  toLoadoutRow,
  type Loadout,
  type LoadoutInput,
  type LoadoutItem,
  type LoadoutItemChanges,
} from './loadout';
import { resolveEntries, summarizeWeights, type LoadoutWeights } from './loadout-weight';

export const loadoutKeys = {
  list: (userId: string) => ['loadouts', userId, 'list'] as const,
  activities: ['activity-types'] as const,
};

/** PostgREST liefert höchstens 1000 Zeilen pro Anfrage; größere Bestände werden seitenweise geladen. */
const PAGE_SIZE = 1000;

export async function fetchAllLoadouts(userId: string): Promise<Loadout[]> {
  const loadouts: Loadout[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('loadouts')
      .select(LOADOUT_SELECT)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    const rows = data ?? [];
    loadouts.push(...mapLoadoutRows(rows));
    if (rows.length < PAGE_SIZE) return loadouts;
  }
}

export function useLoadouts() {
  const userId = useUserId();
  return useQuery({ queryKey: loadoutKeys.list(userId), queryFn: () => fetchAllLoadouts(userId) });
}

/** Eine einzelne Packliste aus dem Listen-Cache (die Liste enthält schon alle Einträge). */
export function useLoadout(id: string | undefined) {
  const { data, ...rest } = useLoadouts();
  const loadout = id ? (data?.find((candidate) => candidate.id === id) ?? null) : null;
  return { ...rest, data: loadout };
}

/** Inventarteile nach Id, für die Auflösung der Packlisteneinträge. */
export function useGearById() {
  const { data, isLoading } = useGearItems();
  const byId = useMemo(() => new Map((data ?? []).map((item) => [item.id, item])), [data]);
  return { gearById: byId, isLoading };
}

/** Gewichte aller Packlisten (nach Id) für Liste und Sortierung. */
export function useLoadoutWeights(loadouts: readonly Loadout[] | undefined) {
  const { gearById, isLoading } = useGearById();
  const weights = useMemo(() => {
    const map = new Map<string, LoadoutWeights>();
    for (const loadout of loadouts ?? []) map.set(loadout.id, summarizeWeights(resolveEntries(loadout.items, gearById)));
    return map;
  }, [loadouts, gearById]);
  return { weights, isLoading };
}

/** Aktivitätsarten ändern sich selten (Admin-gepflegt); einmal pro Sitzung genügt. */
export function useActivityTypes() {
  return useQuery({
    queryKey: loadoutKeys.activities,
    staleTime: 24 * 60 * 60 * 1000,
    queryFn: async (): Promise<ActivityType[]> => {
      const { data, error } = await supabase.from('activity_types').select(ACTIVITY_TYPE_COLUMNS).eq('is_active', true).order('display_order');
      if (error) throw error;
      return parseActivityTypes(data ?? []);
    },
  });
}

function patchList(client: QueryClient, userId: string, update: (loadouts: Loadout[]) => Loadout[]) {
  client.setQueryData<Loadout[]>(loadoutKeys.list(userId), (loadouts) => (loadouts ? update(loadouts) : loadouts));
}

function patchLoadout(client: QueryClient, userId: string, id: string, update: (loadout: Loadout) => Loadout) {
  patchList(client, userId, (loadouts) => loadouts.map((loadout) => (loadout.id === id ? update(loadout) : loadout)));
}

export function useCreateLoadout() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: LoadoutInput) => {
      const { data, error } = await supabase
        .from('loadouts')
        .insert({ ...toLoadoutRow(input), user_id: userId })
        .select(LOADOUT_SELECT)
        .single();
      if (error) throw error;
      const loadout = mapLoadoutRow(data);
      if (!loadout) throw new Error('Unexpected loadout row');
      return loadout;
    },
    onSuccess: (loadout) => patchList(client, userId, (loadouts) => [loadout, ...loadouts]),
  });
}

export function useUpdateLoadout() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, changes }: { id: string; changes: Partial<LoadoutInput> }) => {
      const { data, error } = await supabase
        .from('loadouts')
        .update(toLoadoutRow(changes))
        .eq('id', id)
        .eq('user_id', userId)
        .select(LOADOUT_SELECT)
        .single();
      if (error) throw error;
      const loadout = mapLoadoutRow(data);
      if (!loadout) throw new Error('Unexpected loadout row');
      return loadout;
    },
    onSuccess: (loadout) => patchLoadout(client, userId, loadout.id, () => loadout),
  });
}

export function useDeleteLoadout() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      // loadout_items und die Titelbild-Verweise hängen per Fremdschlüssel (ON DELETE CASCADE) an der Packliste.
      const { error } = await supabase.from('loadouts').delete().eq('id', id).eq('user_id', userId);
      if (error) throw error;
      return id;
    },
    onSuccess: (id) => {
      patchList(client, userId, (loadouts) => loadouts.filter((loadout) => loadout.id !== id));
      // Touren verweisen per trips.loadout_id auf die Packliste (ON DELETE SET NULL).
      void client.invalidateQueries({ queryKey: ['trips', userId] });
    },
  });
}

/** Zeilen für loadout_items aus bestehenden Einträgen (Kopie in eine andere Packliste). */
function copyRows(items: readonly LoadoutItem[], loadoutId: string): Record<string, unknown>[] {
  return items.map((item, position) => ({
    loadout_id: loadoutId,
    gear_item_id: item.gearItemId,
    item_type: item.kind,
    quantity: item.quantity,
    is_worn: item.isWorn,
    is_consumable: item.isConsumable,
    is_luxury: item.isLuxury,
    sort_order: position,
    ...(item.reference
      ? {
          ref_name: item.reference.name,
          ref_brand: item.reference.brand,
          ref_weight_g: item.reference.weightGrams,
          ref_category: item.reference.category,
          ref_image_url: item.reference.imageUrl,
          ref_notes: item.reference.notes,
          ref_product_type_id: item.reference.productTypeId,
        }
      : {}),
  }));
}

/** Kopiert eine Packliste samt Einträgen. Schlägt das Kopieren der Einträge fehl, wird die leere Kopie wieder entfernt. */
export function useDuplicateLoadout() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ source, name }: { source: Loadout; name: string }) => {
      const { data, error } = await supabase
        .from('loadouts')
        .insert({
          ...toLoadoutRow({
            name,
            description: source.description,
            tripDate: source.tripDate,
            activityTypes: source.activityTypes,
            seasons: source.seasons,
          }),
          user_id: userId,
        })
        .select('id')
        .single();
      if (error) throw error;
      const newId = (data as { id: string }).id;

      if (source.items.length > 0) {
        const { error: itemsError } = await supabase.from('loadout_items').insert(copyRows(source.items, newId));
        if (itemsError) {
          await supabase.from('loadouts').delete().eq('id', newId).eq('user_id', userId);
          throw itemsError;
        }
      }

      const { data: full, error: fetchError } = await supabase.from('loadouts').select(LOADOUT_SELECT).eq('id', newId).single();
      if (fetchError) throw fetchError;
      const loadout = mapLoadoutRow(full);
      if (!loadout) throw new Error('Unexpected loadout row');
      return loadout;
    },
    onSuccess: (loadout) => patchList(client, userId, (loadouts) => [loadout, ...loadouts]),
  });
}

/** Fügt Inventarteile einer Packliste hinzu (je Stückzahl 1). Bereits enthaltene Teile werden übersprungen. */
export function useAddLoadoutItems() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ loadout, gearItemIds }: { loadout: Loadout; gearItemIds: string[] }) => {
      const present = new Set(loadout.items.map((item) => item.gearItemId));
      const fresh = [...new Set(gearItemIds)].filter((id) => !present.has(id));
      if (fresh.length === 0) return { loadoutId: loadout.id, added: [] as LoadoutItem[] };

      const start = loadout.items.reduce((max, item) => Math.max(max, item.sortOrder), -1) + 1;
      const { data, error } = await supabase
        .from('loadout_items')
        .insert(
          fresh.map((gearItemId, offset) => ({
            loadout_id: loadout.id,
            gear_item_id: gearItemId,
            item_type: 'linked',
            quantity: 1,
            sort_order: start + offset,
          })),
        )
        .select(LOADOUT_ITEM_COLUMNS);
      if (error) throw error;
      return { loadoutId: loadout.id, added: mapLoadoutItemRows(data ?? []) };
    },
    onSuccess: ({ loadoutId, added }) =>
      patchLoadout(client, userId, loadoutId, (loadout) => ({ ...loadout, items: [...loadout.items, ...added] })),
  });
}

/** Menge, Getragen, Verbrauchbar oder Luxus ändern: Die Liste ändert sich sofort und rollt bei Fehler zurück. */
export function useUpdateLoadoutItem() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ item, changes }: { item: LoadoutItem; changes: LoadoutItemChanges }) => {
      const { error } = await supabase.from('loadout_items').update(toLoadoutItemRow(changes)).eq('id', item.id);
      if (error) throw error;
    },
    onMutate: async ({ item, changes }) => {
      await client.cancelQueries({ queryKey: loadoutKeys.list(userId) });
      const previous = client.getQueryData<Loadout[]>(loadoutKeys.list(userId));
      patchLoadout(client, userId, item.loadoutId, (loadout) => ({
        ...loadout,
        items: loadout.items.map((existing) => (existing.id === item.id ? { ...existing, ...changes } : existing)),
      }));
      return { previous };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) client.setQueryData(loadoutKeys.list(userId), context.previous);
    },
    onSettled: () => client.invalidateQueries({ queryKey: loadoutKeys.list(userId) }),
  });
}

export function useRemoveLoadoutItem() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (item: LoadoutItem) => {
      const { error } = await supabase.from('loadout_items').delete().eq('id', item.id);
      if (error) throw error;
      return item;
    },
    onSuccess: (item) =>
      patchLoadout(client, userId, item.loadoutId, (loadout) => ({
        ...loadout,
        items: loadout.items.filter((existing) => existing.id !== item.id),
      })),
  });
}
