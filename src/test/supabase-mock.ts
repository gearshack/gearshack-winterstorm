/**
 * Ersatz für den Supabase-Client in Tests. Nutzung:
 *   jest.mock('@/lib/supabase/client', () => jest.requireActual('@/test/supabase-mock').clientModule);
 * `setResult('tabelle', …)` legt fest, was Abfragen an diese Tabelle liefern, `setResult('rpc:name', …)` für Funktionsaufrufe.
 * Alle Aufrufe stehen in `calls` ("tabelle.methode" bzw. "rpc.name" mit ihren Argumenten).
 */
export type MockResult = { data: unknown; error: unknown; count?: number | null };
type Resolver = MockResult | ((args: unknown[]) => MockResult);

export const calls: { method: string; args: unknown[] }[] = [];
const results = new Map<string, Resolver>();

export interface MockChannel {
  name: string;
  handlers: { filter: Record<string, unknown>; callback: (payload: Record<string, unknown>) => void }[];
  subscribed: boolean;
}
export const channels: MockChannel[] = [];
export const removedChannels: MockChannel[] = [];

export function setResult(key: string, result: Resolver): void {
  results.set(key, result);
}

export function resetSupabaseMock(): void {
  calls.length = 0;
  results.clear();
  channels.length = 0;
  removedChannels.length = 0;
}

function resolve(key: string, args: unknown[] = []): MockResult {
  const found = results.get(key);
  if (!found) return { data: null, error: null };
  return typeof found === 'function' ? found(args) : found;
}

const METHODS = ['select', 'insert', 'update', 'delete', 'upsert', 'eq', 'neq', 'lt', 'gt', 'in', 'is', 'or', 'order', 'limit', 'range', 'single', 'maybeSingle'];

export const supabase = {
  from(table: string) {
    const chain: Record<string, unknown> = {};
    for (const method of METHODS) {
      chain[method] = (...args: unknown[]) => {
        calls.push({ method: `${table}.${method}`, args });
        return chain;
      };
    }
    chain.then = (onFulfilled: (value: MockResult) => unknown, onRejected?: (reason: unknown) => unknown) => Promise.resolve(resolve(table)).then(onFulfilled, onRejected);
    return chain;
  },
  rpc(name: string, args: unknown) {
    calls.push({ method: `rpc.${name}`, args: [args] });
    return Promise.resolve(resolve(`rpc:${name}`, [args]));
  },
  channel(name: string) {
    const channel: MockChannel = { name, handlers: [], subscribed: false };
    channels.push(channel);
    const builder = {
      on(_type: string, filter: Record<string, unknown>, callback: (payload: Record<string, unknown>) => void) {
        channel.handlers.push({ filter, callback });
        return builder;
      },
      subscribe() {
        channel.subscribed = true;
        return builder;
      },
      channel,
    };
    return builder;
  },
  removeChannel(builder: { channel: MockChannel }) {
    removedChannels.push(builder.channel);
    return Promise.resolve('ok');
  },
  auth: { signOut: jest.fn(async () => ({ error: null })) },
};

export const clientModule = { supabase };
