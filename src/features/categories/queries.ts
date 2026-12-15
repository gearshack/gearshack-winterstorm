import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { supabase } from '@/lib/supabase/client';

import { buildCategoryIndex, CATEGORY_COLUMNS, parseCategories, type CategoryIndex } from './index';

const EMPTY_INDEX: CategoryIndex = { byId: new Map(), children: new Map() };

/** Der Kategoriebaum ändert sich selten (Admin-gepflegt): einmal pro Sitzung laden. */
export function useCategoryIndex(): { index: CategoryIndex; isLoading: boolean } {
  const { data, isLoading } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => {
      const { data: rows, error } = await supabase.from('categories').select(CATEGORY_COLUMNS).limit(1000);
      if (error) throw error;
      return parseCategories(rows ?? []);
    },
    staleTime: 60 * 60_000,
  });
  const index = useMemo(() => (data ? buildCategoryIndex(data) : EMPTY_INDEX), [data]);
  return { index, isLoading };
}
