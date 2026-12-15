import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/use-user-id';
import { supabase } from '@/lib/supabase/client';

import {
  GEAR_ITEM_COLUMNS,
  mapGearItemRow,
  mapGearItemRows,
  toGearItemRow,
  type GearItem,
  type GearItemInput,
} from './gear-item';

export const gearKeys = {
  list: (userId: string) => ['gear', userId, 'list'] as const,
};

/** PostgREST liefert höchstens 1000 Zeilen pro Anfrage; größere Bestände werden seitenweise geladen. */
const PAGE_SIZE = 1000;

export async function fetchAllGearItems(userId: string): Promise<GearItem[]> {
  const items: GearItem[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from('gear_items')
      .select(GEAR_ITEM_COLUMNS)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    const rows = data ?? [];
    items.push(...mapGearItemRows(rows));
    if (rows.length < PAGE_SIZE) return items;
  }
}

export function useGearItems() {
  const userId = useUserId();
  return useQuery({ queryKey: gearKeys.list(userId), queryFn: () => fetchAllGearItems(userId) });
}

/** Ein einzelnes Teil aus dem Listen-Cache (die Liste ist ohnehin geladen). */
export function useGearItem(id: string | undefined) {
  const { data, ...rest } = useGearItems();
  const item = id ? (data?.find((candidate) => candidate.id === id) ?? null) : null;
  return { ...rest, data: item };
}

function patchList(client: QueryClient, userId: string, update: (items: GearItem[]) => GearItem[]) {
  client.setQueryData<GearItem[]>(gearKeys.list(userId), (items) => (items ? update(items) : items));
}

export function useCreateGearItem() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: GearItemInput) => {
      const { data, error } = await supabase
        .from('gear_items')
        .insert({ ...toGearItemRow(input), user_id: userId })
        .select(GEAR_ITEM_COLUMNS)
        .single();
      if (error) throw error;
      const item = mapGearItemRow(data);
      if (!item) throw new Error('Unexpected gear item row');
      return item;
    },
    onSuccess: (item) => patchList(client, userId, (items) => [item, ...items]),
  });
}

export function useUpdateGearItem() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, changes }: { id: string; changes: Partial<GearItemInput> }) => {
      const { data, error } = await supabase
        .from('gear_items')
        .update({ ...toGearItemRow(changes), updated_at: new Date().toISOString() })
        .eq('id', id)
        .eq('user_id', userId)
        .select(GEAR_ITEM_COLUMNS)
        .single();
      if (error) throw error;
      const item = mapGearItemRow(data);
      if (!item) throw new Error('Unexpected gear item row');
      return item;
    },
    onSuccess: (item) => patchList(client, userId, (items) => items.map((existing) => (existing.id === item.id ? item : existing))),
  });
}

/** Favorit umschalten: Die Liste ändert sich sofort und rollt bei Fehler zurück. */
export function useToggleFavourite() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, isFavourite }: { id: string; isFavourite: boolean }) => {
      const { error } = await supabase
        .from('gear_items')
        .update({ is_favourite: isFavourite, updated_at: new Date().toISOString() })
        .eq('id', id)
        .eq('user_id', userId);
      if (error) throw error;
    },
    onMutate: async ({ id, isFavourite }) => {
      await client.cancelQueries({ queryKey: gearKeys.list(userId) });
      const previous = client.getQueryData<GearItem[]>(gearKeys.list(userId));
      patchList(client, userId, (items) => items.map((item) => (item.id === id ? { ...item, isFavourite } : item)));
      return { previous };
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) client.setQueryData(gearKeys.list(userId), context.previous);
    },
    onSettled: () => client.invalidateQueries({ queryKey: gearKeys.list(userId) }),
  });
}

export function useDeleteGearItem() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('gear_items').delete().eq('id', id).eq('user_id', userId);
      if (error) throw error;
      return id;
    },
    onSuccess: (id) => {
      patchList(client, userId, (items) => items.filter((item) => item.id !== id));
      // Packlisten enthalten das Teil nicht mehr (loadout_items.gear_item_id).
      void client.invalidateQueries({ queryKey: ['loadouts', userId] });
    },
  });
}
