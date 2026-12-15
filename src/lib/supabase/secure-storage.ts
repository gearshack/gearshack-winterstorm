import * as SecureStore from 'expo-secure-store';

/**
 * Speicher-Adapter für supabase-js auf Basis des iOS-Keychain / Android-Keystore.
 *
 * Eine Supabase-Session (JSON mit Access-/Refresh-Token und User-Objekt) ist
 * größer als die 2048 Bytes, die expo-secure-store pro Wert empfiehlt. Der
 * Adapter teilt Werte deshalb in Stücke und legt sie unter `<key>.<n>` ab,
 * die Anzahl unter `<key>.n`.
 */

/** Sicher unter 2048 Bytes, auch wenn jedes Zeichen bis zu 3 Bytes belegt. */
export const CHUNK_SIZE = 600;

export interface KeyValueStore {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

export interface AsyncStorageLike {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

/**
 * Teilt einen String in Stücke von höchstens `size` UTF-16-Einheiten, ohne ein
 * Surrogatpaar (z. B. Emoji im Namen) zu zerschneiden.
 */
export function splitIntoChunks(value: string, size: number = CHUNK_SIZE): string[] {
  const chunks: string[] = [];
  let start = 0;
  while (start < value.length) {
    let end = Math.min(start + size, value.length);
    if (end < value.length) {
      const last = value.charCodeAt(end - 1);
      const isHighSurrogate = last >= 0xd800 && last <= 0xdbff;
      if (isHighSurrogate) end -= 1;
    }
    chunks.push(value.slice(start, end));
    start = end;
  }
  return chunks;
}

const countKey = (key: string) => `${key}.n`;
const chunkKey = (key: string, index: number) => `${key}.${index}`;

export function createChunkedStorage(store: KeyValueStore = SecureStore): AsyncStorageLike {
  async function readCount(key: string): Promise<number | null> {
    const raw = await store.getItemAsync(countKey(key));
    if (raw === null) return null;
    const count = Number.parseInt(raw, 10);
    return Number.isInteger(count) && count >= 0 ? count : null;
  }

  async function removeChunks(key: string, count: number): Promise<void> {
    await Promise.all(
      Array.from({ length: count }, (_, i) => store.deleteItemAsync(chunkKey(key, i))),
    );
  }

  return {
    async getItem(key) {
      const count = await readCount(key);
      if (count === null) return null;
      const parts = await Promise.all(
        Array.from({ length: count }, (_, i) => store.getItemAsync(chunkKey(key, i))),
      );
      // Fehlt ein Stück (z. B. nach abgebrochenem Schreibvorgang), gilt die Session als nicht vorhanden.
      if (parts.some((part) => part === null)) return null;
      return parts.join('');
    },

    async setItem(key, value) {
      const previousCount = (await readCount(key)) ?? 0;
      const chunks = splitIntoChunks(value);
      await Promise.all(chunks.map((chunk, i) => store.setItemAsync(chunkKey(key, i), chunk)));
      // Der Zähler kommt zuletzt: Erst damit wird der neue Wert sichtbar.
      await store.setItemAsync(countKey(key), String(chunks.length));
      if (previousCount > chunks.length) {
        await Promise.all(
          Array.from({ length: previousCount - chunks.length }, (_, i) =>
            store.deleteItemAsync(chunkKey(key, chunks.length + i)),
          ),
        );
      }
    },

    async removeItem(key) {
      const count = await readCount(key);
      await store.deleteItemAsync(countKey(key));
      if (count !== null) await removeChunks(key, count);
    },
  };
}

export const secureStorage = createChunkedStorage();
