import { friend, friendRequest, requestRow } from '@/test/social-fixtures';

import { buildFriendItems, canonicalPair, FriendError, mapFriendshipRows, mapRequestRows, parseFriendRpc, toFriends, toRequests } from '../friends';

describe('parseFriendRpc', () => {
  it('liefert bei Erfolg Anfragekennung und Antwort', () => {
    expect(parseFriendRpc({ success: true, request_id: 'r9' })).toEqual({ requestId: 'r9', accepted: null });
    expect(parseFriendRpc({ success: true, accepted: true })).toEqual({ requestId: null, accepted: true });
    expect(parseFriendRpc({ success: true, accepted: false })).toEqual({ requestId: null, accepted: false });
  });

  it('wirft bekannte Fehlercodes des Servers', () => {
    for (const code of ['no_message_exchange', 'already_friends', 'request_already_sent', 'request_not_found'] as const) {
      expect(() => parseFriendRpc({ success: false, error: code })).toThrow(expect.objectContaining({ name: 'FriendError', code }));
    }
  });

  it('wirft bei unbekanntem Fehler und unlesbarer Antwort "unknown"', () => {
    expect(() => parseFriendRpc({ success: false, error: 'etwas' })).toThrow(expect.objectContaining({ code: 'unknown' }));
    expect(() => parseFriendRpc({ success: false })).toThrow(FriendError);
    expect(() => parseFriendRpc(null)).toThrow(expect.objectContaining({ code: 'unknown' }));
    expect(() => parseFriendRpc('ok')).toThrow(FriendError);
  });
});

describe('mapFriendshipRows', () => {
  it('nimmt die jeweils andere Seite als Freund, egal auf welcher Seite man steht', () => {
    const rows = [
      { user_id: 'u1', friend_id: 'u2', created_at: '2026-11-01T00:00:00Z' },
      { user_id: 'u0', friend_id: 'u1', created_at: '2026-11-02T00:00:00Z' },
    ];
    expect(mapFriendshipRows(rows, 'u1')).toEqual([
      { id: 'u2', since: '2026-11-01T00:00:00Z' },
      { id: 'u0', since: '2026-11-02T00:00:00Z' },
    ]);
  });

  it('lässt Dubletten, Selbstbezüge und unlesbare Zeilen weg', () => {
    const rows = [{ user_id: 'u1', friend_id: 'u2' }, { user_id: 'u2', friend_id: 'u1' }, { user_id: 'u1', friend_id: 'u1' }, { user_id: 5 }];
    expect(mapFriendshipRows(rows, 'u1')).toEqual([{ id: 'u2', since: '' }]);
    expect(mapFriendshipRows(undefined, 'u1')).toEqual([]);
  });
});

describe('mapRequestRows', () => {
  const now = new Date('2026-12-20T00:00:00Z').getTime();

  it('trennt eingehende und gesendete Anfragen und nennt die andere Person', () => {
    const rows = [requestRow({ id: 'in', sender_id: 'u3', recipient_id: 'u1' }), requestRow({ id: 'out', sender_id: 'u1', recipient_id: 'u4', message: ' Hallo ' })];
    expect(mapRequestRows(rows, 'u1', now)).toEqual([
      expect.objectContaining({ id: 'in', userId: 'u3', direction: 'incoming', message: null }),
      expect.objectContaining({ id: 'out', userId: 'u4', direction: 'outgoing', message: 'Hallo' }),
    ]);
  });

  it('lässt abgelaufene, beantwortete und fremde Anfragen weg', () => {
    const rows = [
      requestRow({ id: 'abgelaufen', expires_at: '2026-12-19T00:00:00Z' }),
      requestRow({ id: 'angenommen', status: 'accepted' }),
      requestRow({ id: 'fremd', sender_id: 'u8', recipient_id: 'u9' }),
      requestRow({ id: 'offen', expires_at: null }),
    ];
    expect(mapRequestRows(rows, 'u1', now).map((r) => r.id)).toEqual(['offen']);
    expect(mapRequestRows('kaputt', 'u1', now)).toEqual([]);
  });
});

describe('toFriends und toRequests', () => {
  const profiles = new Map([['u2', { name: 'Mira Berg', avatar: 'https://x/mira.png' }]]);

  it('ergänzen Namen und Bilder; fehlende Profile bleiben ohne Namen', () => {
    expect(toFriends([{ id: 'u2', since: 's' }, { id: 'u9', since: 't' }], profiles)).toEqual([
      { id: 'u2', since: 's', name: 'Mira Berg', avatar: 'https://x/mira.png' },
      { id: 'u9', since: 't', name: null, avatar: null },
    ]);
    const [request] = toRequests([{ id: 'r', userId: 'u2', message: null, createdAt: '', direction: 'incoming' }], profiles);
    expect(request).toMatchObject({ name: 'Mira Berg', avatar: 'https://x/mira.png' });
  });
});

describe('canonicalPair', () => {
  it('ordnet wie LEAST/GREATEST in der Datenbank, klein geschrieben', () => {
    expect(canonicalPair('B', 'a')).toEqual(['a', 'b']);
    expect(canonicalPair('a', 'B')).toEqual(['a', 'b']);
  });
});

describe('buildFriendItems', () => {
  it('ordnet Anfragen, gesendete Anfragen und Freunde (alphabetisch) mit Überschriften', () => {
    const items = buildFriendItems(
      [friendRequest({ id: 'r1' }), friendRequest({ id: 'r2', direction: 'outgoing' })],
      [friend({ id: 'u5', name: 'Zoe' }), friend({ id: 'u6', name: 'anna' }), friend({ id: 'u7', name: null })],
    );
    expect(items.map((item) => item.key)).toEqual(['header-requests', 'in-r1', 'header-sent', 'out-r2', 'header-friends', 'friend-u7', 'friend-u6', 'friend-u5']);
  });

  it('lässt leere Abschnitte samt Überschrift weg', () => {
    expect(buildFriendItems([], [])).toEqual([]);
    expect(buildFriendItems([friendRequest()], []).map((item) => item.key)).toEqual(['header-requests', 'in-r1']);
    expect(buildFriendItems([], [friend()]).map((item) => item.key)).toEqual(['header-friends', 'friend-u2']);
  });
});
