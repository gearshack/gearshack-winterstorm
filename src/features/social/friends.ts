import { z } from 'zod';

/** Fehler der Freundschaftsfunktionen des Servers (`success: false, error: …`). */
export type FriendErrorCode = 'no_message_exchange' | 'already_friends' | 'request_already_sent' | 'request_not_found' | 'unknown';

export class FriendError extends Error {
  constructor(public readonly code: FriendErrorCode) {
    super(code);
    this.name = 'FriendError';
  }
}

const KNOWN_CODES: readonly FriendErrorCode[] = ['no_message_exchange', 'already_friends', 'request_already_sent', 'request_not_found'];

const rpcSchema = z.object({ success: z.boolean(), error: z.string().nullish(), request_id: z.string().nullish(), accepted: z.boolean().nullish() });

/** Wertet die JSON-Antwort von `send_friend_request` und `respond_to_friend_request` aus; bei `success: false` oder Unlesbarem ein `FriendError`. */
export function parseFriendRpc(data: unknown): { requestId: string | null; accepted: boolean | null } {
  const parsed = rpcSchema.safeParse(data);
  if (!parsed.success) throw new FriendError('unknown');
  if (!parsed.data.success) {
    const code = KNOWN_CODES.find((known) => known === parsed.data.error);
    throw new FriendError(code ?? 'unknown');
  }
  return { requestId: parsed.data.request_id ?? null, accepted: parsed.data.accepted ?? null };
}

export interface Friend {
  id: string;
  name: string | null;
  avatar: string | null;
  /** Seit wann man befreundet ist (ISO). */
  since: string;
}

export interface FriendRequest {
  id: string;
  /** Die andere Person: bei eingehenden der Absender, bei ausgehenden der Empfänger. */
  userId: string;
  name: string | null;
  avatar: string | null;
  message: string | null;
  createdAt: string;
  direction: 'incoming' | 'outgoing';
}

export interface PublicProfile {
  name: string | null;
  avatar: string | null;
}

const friendshipSchema = z.object({ user_id: z.string(), friend_id: z.string(), created_at: z.string().nullish() });

/** Freundschaften sind in kanonischer Reihenfolge gespeichert (kleinere Kennung zuerst): die andere Seite ist der Freund. */
export function mapFriendshipRows(rows: unknown, myId: string): { id: string; since: string }[] {
  if (!Array.isArray(rows)) return [];
  const seen = new Set<string>();
  return rows.flatMap((row) => {
    const parsed = friendshipSchema.safeParse(row);
    if (!parsed.success) return [];
    const id = parsed.data.user_id === myId ? parsed.data.friend_id : parsed.data.user_id;
    if (id === myId || seen.has(id)) return [];
    seen.add(id);
    return [{ id, since: parsed.data.created_at ?? '' }];
  });
}

export function toFriends(rows: { id: string; since: string }[], profiles: ReadonlyMap<string, PublicProfile>): Friend[] {
  return rows.map(({ id, since }) => ({ id, since, name: profiles.get(id)?.name ?? null, avatar: profiles.get(id)?.avatar ?? null }));
}

const requestSchema = z.object({
  id: z.string(),
  sender_id: z.string(),
  recipient_id: z.string(),
  message: z.string().nullish(),
  status: z.string(),
  created_at: z.string().nullish(),
  expires_at: z.string().nullish(),
});

/** Offene, noch nicht abgelaufene Anfragen. `now` ist für Tests einstellbar. */
export function mapRequestRows(rows: unknown, myId: string, now: number = Date.now()): Omit<FriendRequest, 'name' | 'avatar'>[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row) => {
    const parsed = requestSchema.safeParse(row);
    if (!parsed.success || parsed.data.status !== 'pending') return [];
    const r = parsed.data;
    if (r.expires_at && new Date(r.expires_at).getTime() <= now) return [];
    const incoming = r.recipient_id === myId;
    if (!incoming && r.sender_id !== myId) return [];
    return [{ id: r.id, userId: incoming ? r.sender_id : r.recipient_id, message: r.message?.trim() || null, createdAt: r.created_at ?? '', direction: incoming ? ('incoming' as const) : ('outgoing' as const) }];
  });
}

export function toRequests(rows: Omit<FriendRequest, 'name' | 'avatar'>[], profiles: ReadonlyMap<string, PublicProfile>): FriendRequest[] {
  return rows.map((row) => ({ ...row, name: profiles.get(row.userId)?.name ?? null, avatar: profiles.get(row.userId)?.avatar ?? null }));
}

/** Kanonische Reihenfolge einer Freundschaft wie in der Datenbank (`LEAST`/`GREATEST`). */
export function canonicalPair(a: string, b: string): [string, string] {
  const [x, y] = [a.toLowerCase(), b.toLowerCase()];
  return x <= y ? [x, y] : [y, x];
}

export type FriendListItem =
  | { kind: 'header'; key: string; section: 'requests' | 'sent' | 'friends' }
  | { kind: 'incoming'; key: string; request: FriendRequest }
  | { kind: 'outgoing'; key: string; request: FriendRequest }
  | { kind: 'friend'; key: string; friend: Friend };

/** Reihenfolge der Liste: eingehende Anfragen, gesendete Anfragen, Freunde (alphabetisch). Abschnitte ohne Einträge entfallen. */
export function buildFriendItems(requests: readonly FriendRequest[], friends: readonly Friend[]): FriendListItem[] {
  const incoming = requests.filter((request) => request.direction === 'incoming');
  const outgoing = requests.filter((request) => request.direction === 'outgoing');
  const sorted = [...friends].sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', undefined, { sensitivity: 'base' }));
  return [
    ...(incoming.length > 0 ? [{ kind: 'header' as const, key: 'header-requests', section: 'requests' as const }, ...incoming.map((request) => ({ kind: 'incoming' as const, key: `in-${request.id}`, request }))] : []),
    ...(outgoing.length > 0 ? [{ kind: 'header' as const, key: 'header-sent', section: 'sent' as const }, ...outgoing.map((request) => ({ kind: 'outgoing' as const, key: `out-${request.id}`, request }))] : []),
    ...(sorted.length > 0 ? [{ kind: 'header' as const, key: 'header-friends', section: 'friends' as const }, ...sorted.map((friend) => ({ kind: 'friend' as const, key: `friend-${friend.id}`, friend }))] : []),
  ];
}
