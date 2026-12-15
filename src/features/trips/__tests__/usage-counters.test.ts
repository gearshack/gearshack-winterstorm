import { adjustUsageCounters, chunk } from '../usage-counters';

type Result = { data: unknown; error: unknown };
const mockResults: Record<string, Result[]> = {};
const mockCalls: { table: string; method: string; args: unknown[] }[] = [];

jest.mock('@/lib/supabase/client', () => ({
  supabase: {
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      for (const method of ['select', 'update', 'in', 'eq']) {
        chain[method] = (...args: unknown[]) => {
          mockCalls.push({ table, method, args });
          return chain;
        };
      }
      chain.then = (resolve: (value: Result) => unknown) => resolve(mockResults[table]?.shift() ?? { data: null, error: null });
      return chain;
    },
  },
}));

beforeEach(() => {
  mockCalls.length = 0;
  for (const key of Object.keys(mockResults)) delete mockResults[key];
});

describe('chunk', () => {
  it('teilt in Pakete der angegebenen Größe', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 3)).toEqual([]);
  });
});

describe('adjustUsageCounters', () => {
  it('liest die Zähler und schreibt sie um die Differenz verändert zurück', async () => {
    mockResults.gear_items = [
      { data: [{ id: 'g1', used_count: 2, total_days_used: 5 }, { id: 'g2', used_count: 0, total_days_used: 0 }], error: null },
      { data: null, error: null },
      { data: null, error: null },
    ];
    const ok = await adjustUsageCounters('u1', ['g1', 'g2', 'g1'], 1, 3);
    expect(ok).toBe(true);
    const updates = mockCalls.filter((call) => call.method === 'update').map((call) => call.args[0]);
    expect(updates).toEqual([
      { used_count: 3, total_days_used: 8 },
      { used_count: 1, total_days_used: 3 },
    ]);
    // Nur Zeilen des Nutzers werden angefasst.
    expect(mockCalls.filter((call) => call.method === 'eq').every((call) => call.args[0] === 'user_id' || call.args[0] === 'id')).toBe(true);
  });

  it('geht nie unter null', async () => {
    mockResults.gear_items = [{ data: [{ id: 'g1', used_count: 0, total_days_used: 1 }], error: null }, { data: null, error: null }];
    await adjustUsageCounters('u1', ['g1'], -1, -5);
    expect(mockCalls.find((call) => call.method === 'update')?.args[0]).toEqual({ used_count: 0, total_days_used: 0 });
  });

  it('macht ohne Teile oder ohne Änderung nichts', async () => {
    expect(await adjustUsageCounters('u1', [], 1, 1)).toBe(true);
    expect(await adjustUsageCounters('u1', ['g1'], 0, 0)).toBe(true);
    expect(mockCalls).toHaveLength(0);
  });

  it('meldet Fehler als false, ohne zu werfen', async () => {
    mockResults.gear_items = [{ data: null, error: new Error('rls') }];
    expect(await adjustUsageCounters('u1', ['g1'], 1, 1)).toBe(false);

    mockResults.gear_items = [{ data: [{ id: 'g1', used_count: 1, total_days_used: 1 }], error: null }, { data: null, error: new Error('rls') }];
    expect(await adjustUsageCounters('u1', ['g1'], 1, 1)).toBe(false);
  });

  it('überspringt unlesbare Zeilen', async () => {
    mockResults.gear_items = [{ data: [{ kaputt: true }], error: null }];
    expect(await adjustUsageCounters('u1', ['g1'], 1, 1)).toBe(true);
    expect(mockCalls.some((call) => call.method === 'update')).toBe(false);
  });
});
