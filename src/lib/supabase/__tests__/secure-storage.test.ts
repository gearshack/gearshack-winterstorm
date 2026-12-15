import { CHUNK_SIZE, createChunkedStorage, splitIntoChunks, type KeyValueStore } from '../secure-storage';

function createFakeStore() {
  const data = new Map<string, string>();
  const store: KeyValueStore = {
    getItemAsync: async (key) => data.get(key) ?? null,
    setItemAsync: async (key, value) => {
      data.set(key, value);
    },
    deleteItemAsync: async (key) => {
      data.delete(key);
    },
  };
  return { data, store };
}

describe('splitIntoChunks', () => {
  it('liefert bei leerem Text keine Stücke', () => {
    expect(splitIntoChunks('')).toEqual([]);
  });

  it('teilt in Stücke fester Größe und fügt sich wieder zusammen', () => {
    const value = 'a'.repeat(CHUNK_SIZE * 2 + 17);
    const chunks = splitIntoChunks(value);
    expect(chunks).toHaveLength(3);
    expect(chunks.every((chunk) => chunk.length <= CHUNK_SIZE)).toBe(true);
    expect(chunks.join('')).toBe(value);
  });

  it('zerschneidet kein Surrogatpaar', () => {
    // 599 Zeichen + Emoji (2 UTF-16-Einheiten): Die Grenze bei 600 läge mitten im Emoji.
    const value = `${'a'.repeat(CHUNK_SIZE - 1)}😀${'b'.repeat(10)}`;
    const chunks = splitIntoChunks(value);
    expect(chunks.join('')).toBe(value);
    for (const chunk of chunks) {
      const last = chunk.charCodeAt(chunk.length - 1);
      expect(last >= 0xd800 && last <= 0xdbff).toBe(false);
    }
  });
});

describe('createChunkedStorage', () => {
  it('speichert und liest lange Werte', async () => {
    const { store, data } = createFakeStore();
    const storage = createChunkedStorage(store);
    const value = JSON.stringify({ token: 'x'.repeat(2500) });

    await storage.setItem('session', value);

    expect(await storage.getItem('session')).toBe(value);
    expect(data.get('session.n')).toBe(String(Math.ceil(value.length / CHUNK_SIZE)));
    for (const stored of data.values()) expect(stored.length).toBeLessThanOrEqual(CHUNK_SIZE);
  });

  it('liefert null für unbekannte Schlüssel', async () => {
    const storage = createChunkedStorage(createFakeStore().store);
    expect(await storage.getItem('missing')).toBeNull();
  });

  it('räumt überzählige Stücke auf, wenn der neue Wert kürzer ist', async () => {
    const { store, data } = createFakeStore();
    const storage = createChunkedStorage(store);

    await storage.setItem('session', 'x'.repeat(CHUNK_SIZE * 3));
    await storage.setItem('session', 'kurz');

    expect(await storage.getItem('session')).toBe('kurz');
    expect([...data.keys()].sort()).toEqual(['session.0', 'session.n']);
  });

  it('behandelt eine Session mit fehlendem Stück als nicht vorhanden', async () => {
    const { store, data } = createFakeStore();
    const storage = createChunkedStorage(store);

    await storage.setItem('session', 'x'.repeat(CHUNK_SIZE * 2));
    data.delete('session.1');

    expect(await storage.getItem('session')).toBeNull();
  });

  it('entfernt Zähler und alle Stücke', async () => {
    const { store, data } = createFakeStore();
    const storage = createChunkedStorage(store);

    await storage.setItem('session', 'x'.repeat(CHUNK_SIZE * 2 + 1));
    await storage.removeItem('session');

    expect(data.size).toBe(0);
    expect(await storage.getItem('session')).toBeNull();
  });

  it('hält mehrere Schlüssel getrennt', async () => {
    const storage = createChunkedStorage(createFakeStore().store);
    await storage.setItem('a', '1'.repeat(700));
    await storage.setItem('b', '2'.repeat(10));
    await storage.removeItem('a');
    expect(await storage.getItem('b')).toBe('2'.repeat(10));
  });
});
