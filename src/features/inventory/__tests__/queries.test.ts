import { fetchAllGearItems } from '../queries';

const mockRange = jest.fn();
jest.mock('@/lib/supabase/client', () => {
  const chain: Record<string, unknown> = {};
  chain.select = () => chain;
  chain.eq = () => chain;
  chain.order = () => chain;
  chain.range = (...args: unknown[]) => mockRange(...args);
  return { supabase: { from: () => chain } };
});

const row = (n: number) => ({ id: `id-${n}`, name: `Item ${n}`, quantity: 1 });

describe('fetchAllGearItems', () => {
  beforeEach(() => mockRange.mockReset());

  it('lädt in einer Anfrage, wenn die Seite nicht voll ist', async () => {
    mockRange.mockResolvedValueOnce({ data: [row(1), row(2)], error: null });
    const items = await fetchAllGearItems('u1');
    expect(items.map((i) => i.id)).toEqual(['id-1', 'id-2']);
    expect(mockRange).toHaveBeenCalledTimes(1);
    expect(mockRange).toHaveBeenCalledWith(0, 999);
  });

  it('holt weitere Seiten, solange die letzte voll war (PostgREST-Limit 1000)', async () => {
    mockRange
      .mockResolvedValueOnce({ data: Array.from({ length: 1000 }, (_, i) => row(i)), error: null })
      .mockResolvedValueOnce({ data: [row(1000)], error: null });
    const items = await fetchAllGearItems('u1');
    expect(items).toHaveLength(1001);
    expect(mockRange).toHaveBeenNthCalledWith(2, 1000, 1999);
  });

  it('wirft Datenbankfehler weiter, damit React Query sie anzeigen kann', async () => {
    mockRange.mockResolvedValueOnce({ data: null, error: new Error('boom') });
    await expect(fetchAllGearItems('u1')).rejects.toThrow('boom');
  });

  it('überspringt unlesbare Zeilen, ohne die Liste zu verlieren', async () => {
    mockRange.mockResolvedValueOnce({ data: [row(1), { kaputt: true }], error: null });
    expect(await fetchAllGearItems('u1')).toHaveLength(1);
  });
});
