import { conversation, conversationRow, message, messageRow, participant } from '@/test/messaging-fixtures';

import {
  addMessage,
  buildThreadItems,
  conversationName,
  directPartner,
  flattenMessages,
  isPendingId,
  mapConversationRows,
  mapMessageRow,
  MESSAGE_MAX_LENGTH,
  newPendingId,
  othersOf,
  parseMessageInput,
  patchMessage,
  removeMessage,
  replaceMessage,
  sortConversations,
  toMessageType,
  totalUnread,
  typeLabelKey,
  type MessagesData,
} from '../messaging';

function data(...pages: ReturnType<typeof message>[][]): MessagesData {
  return { pages: pages.map((messages, i) => ({ messages, nextCursor: i < pages.length - 1 ? 'next' : null })), pageParams: pages.map(() => null) };
}

describe('mapConversationRows', () => {
  it('liest Unterhaltung, Teilnehmer und letzte Nachricht', () => {
    const [c] = mapConversationRows([conversationRow()]);
    expect(c).toMatchObject({ id: 'c1', type: 'direct', unread: 2, muted: false, archived: false, updatedAt: '2026-12-15T10:00:00Z' });
    expect(c.participants.map((p) => p.name)).toEqual(['Jyn Berg', 'Mira Berg']);
    expect(c.participants[1].avatar).toBe('https://x/mira.png');
    expect(c.lastMessage).toMatchObject({ content: 'Hallo!', type: 'text', senderId: 'u2', senderName: 'Mira Berg' });
  });

  it('verträgt fehlende Felder und überspringt unlesbare Zeilen', () => {
    const rows = mapConversationRows([conversationRow({ last_message: null, participants: null, unread_count: null, is_muted: null }), { kaputt: true }, conversationRow({ conv_id: 'c2', conv_type: 'group', conv_name: ' Hüttentour ' })]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ lastMessage: null, participants: [], unread: 0, muted: false });
    expect(rows[1]).toMatchObject({ id: 'c2', type: 'group', name: 'Hüttentour' });
  });

  it('liefert bei Nicht-Listen eine leere Liste', () => {
    expect(mapConversationRows(null)).toEqual([]);
    expect(mapConversationRows({})).toEqual([]);
  });

  it('wertet unbekannte Nachrichtenarten als nicht unterstützt', () => {
    const [c] = mapConversationRows([conversationRow({ last_message: { id: 'm', content: null, message_type: 'hologram', sender_id: 'u2', sender_name: null, created_at: '2026-12-15T10:00:00Z' } })]);
    expect(c.lastMessage?.type).toBe('unsupported');
    expect(toMessageType('image')).toBe('image');
    expect(toMessageType(undefined)).toBe('unsupported');
  });
});

describe('Unterhaltung: Titel, Partner, Zähler', () => {
  it('nimmt in Zweier-Unterhaltungen den Namen des Gegenübers', () => {
    expect(conversationName(conversation(), 'u1')).toBe('Mira Berg');
    expect(directPartner(conversation(), 'u1')?.id).toBe('u2');
    expect(othersOf(conversation(), 'u1').map((p) => p.id)).toEqual(['u2']);
  });

  it('kennt kein Gegenüber, wenn sein Profil fehlt', () => {
    const c = conversation({ participants: [participant({ id: 'u1', name: 'Jyn Berg' })] });
    expect(directPartner(c, 'u1')).toBeNull();
    expect(conversationName(c, 'u1')).toBeNull();
  });

  it('nimmt bei Gruppen den Gruppennamen, sonst die Namen der anderen', () => {
    const members = [participant({ id: 'u1', name: 'Jyn' }), participant({ id: 'u2', name: 'Mira' }), participant({ id: 'u3', name: 'Jonas' })];
    expect(conversationName(conversation({ type: 'group', name: 'Hüttentour', participants: members }), 'u1')).toBe('Hüttentour');
    expect(conversationName(conversation({ type: 'group', name: null, participants: members }), 'u1')).toBe('Mira, Jonas');
    expect(directPartner(conversation({ type: 'group', participants: members }), 'u1')).toBeNull();
  });

  it('sortiert die neueste zuerst', () => {
    const sorted = sortConversations([conversation({ id: 'a', updatedAt: '2026-12-01T00:00:00Z' }), conversation({ id: 'b', updatedAt: '2026-12-10T00:00:00Z' })]);
    expect(sorted.map((c) => c.id)).toEqual(['b', 'a']);
  });

  it('zählt Ungelesenes ohne stummgeschaltete Unterhaltungen', () => {
    expect(totalUnread([conversation({ unread: 2 }), conversation({ unread: 5, muted: true }), conversation({ unread: 1 })])).toBe(3);
    expect(totalUnread([])).toBe(0);
  });
});

describe('mapMessageRow', () => {
  it('liest eine Textnachricht', () => {
    expect(mapMessageRow(messageRow())).toEqual({ id: 'm1', conversationId: 'c1', senderId: 'u2', content: 'Hallo!', type: 'text', mediaUrl: null, metadata: {}, createdAt: '2026-12-15T10:00:00Z', status: 'sent' });
  });

  it('behält Daten anderer Arten und verwirft Unbrauchbares', () => {
    expect(mapMessageRow(messageRow({ message_type: 'location', metadata: { place_name: 'Brocken' } }))).toMatchObject({ type: 'location', metadata: { place_name: 'Brocken' } });
    expect(mapMessageRow(messageRow({ metadata: ['kein', 'Objekt'] }))?.metadata).toEqual({});
    expect(mapMessageRow(messageRow({ sender_id: null }))?.senderId).toBeNull();
    expect(mapMessageRow({ id: 'x' })).toBeNull();
    expect(mapMessageRow(null)).toBeNull();
  });

  it('benennt Arten, die kein Text sind', () => {
    expect(typeLabelKey('text')).toBeNull();
    expect(typeLabelKey('image')).toBe('image');
    expect(typeLabelKey('unsupported')).toBe('unsupported');
  });
});

describe('parseMessageInput', () => {
  it('kürzt Leerraum und lehnt Leeres ab', () => {
    expect(parseMessageInput('  Hallo  ')).toEqual({ ok: true, content: 'Hallo' });
    expect(parseMessageInput('   \n ')).toEqual({ ok: false, error: 'empty' });
  });

  it('zählt Zeichen statt UTF-16-Einheiten', () => {
    expect(parseMessageInput('🏔️'.repeat(10))).toMatchObject({ ok: true });
    expect(parseMessageInput('a'.repeat(MESSAGE_MAX_LENGTH))).toMatchObject({ ok: true });
    expect(parseMessageInput('a'.repeat(MESSAGE_MAX_LENGTH + 1))).toEqual({ ok: false, error: 'tooLong' });
  });
});

describe('Zwischenspeicher der Nachrichten', () => {
  it('fügt neue Nachrichten vorn ein und ignoriert Doppelte', () => {
    const start = data([message({ id: 'a' })]);
    const next = addMessage(start, message({ id: 'b' }));
    expect(next.pages[0].messages.map((m) => m.id)).toEqual(['b', 'a']);
    expect(addMessage(next, message({ id: 'a' }))).toBe(next);
  });

  it('legt ohne Daten eine Seite an', () => {
    expect(addMessage(undefined, message({ id: 'a' })).pages[0].messages).toHaveLength(1);
  });

  it('ersetzt die lokale Nachricht durch die gespeicherte', () => {
    const pending = message({ id: 'pending-1', status: 'sending', senderId: 'u1' });
    const result = replaceMessage(data([pending, message({ id: 'a' })]), 'pending-1', message({ id: 'real', senderId: 'u1' }));
    expect(result.pages[0].messages.map((m) => m.id)).toEqual(['real', 'a']);
    expect(result.pages[0].messages[0].status).toBe('sent');
  });

  it('lässt die lokale entfallen, wenn die gespeicherte schon per Echtzeit da ist', () => {
    const result = replaceMessage(data([message({ id: 'pending-1', status: 'sending' }), message({ id: 'real' })]), 'pending-1', message({ id: 'real' }));
    expect(result.pages[0].messages.map((m) => m.id)).toEqual(['real']);
  });

  it('ändert und entfernt einzelne Nachrichten, auch über Seiten hinweg', () => {
    const start = data([message({ id: 'a' })], [message({ id: 'b' })]);
    expect(patchMessage(start, 'b', { status: 'failed' })?.pages[1].messages[0].status).toBe('failed');
    expect(removeMessage(start, 'a')?.pages[0].messages).toEqual([]);
    expect(patchMessage(undefined, 'a', {})).toBeUndefined();
    expect(removeMessage(undefined, 'a')).toBeUndefined();
  });

  it('flacht Seiten ab, ohne Doppelte', () => {
    const flat = flattenMessages(data([message({ id: 'a' }), message({ id: 'b' })], [message({ id: 'b' }), message({ id: 'c' })]));
    expect(flat.map((m) => m.id)).toEqual(['a', 'b', 'c']);
    expect(flattenMessages(undefined)).toEqual([]);
  });

  it('vergibt eindeutige lokale Kennungen', () => {
    const a = newPendingId();
    const b = newPendingId();
    expect(a).not.toBe(b);
    expect(isPendingId(a)).toBe(true);
    expect(isPendingId('4f9c')).toBe(false);
  });
});

describe('buildThreadItems', () => {
  // Neueste zuerst: m3 (heute 12:00), m2 (heute 09:00), m1 (gestern 20:00)
  const messages = [
    message({ id: 'm3', senderId: 'u2', createdAt: '2026-12-15T12:00:00' }),
    message({ id: 'm2', senderId: 'u3', createdAt: '2026-12-15T09:00:00' }),
    message({ id: 'm1', senderId: 'u3', createdAt: '2026-12-14T20:00:00' }),
  ];

  it('setzt hinter die älteste Nachricht eines Tages einen Tagestrenner', () => {
    const items = buildThreadItems(messages, { group: false });
    expect(items.map((i) => i.key)).toEqual(['m3', 'm2', 'day-2026-12-15', 'm1', 'day-2026-12-14']);
  });

  it('zeigt in Gruppen den Absender nur, wenn er wechselt oder der Tag beginnt', () => {
    const items = buildThreadItems(messages, { group: true });
    const shown = items.flatMap((i) => (i.kind === 'message' ? [[i.message.id, i.showSender] as const] : []));
    expect(shown).toEqual([
      ['m3', true],
      ['m2', true], // älteste des Tages: neuer Block
      ['m1', true],
    ]);
    const sameDay = buildThreadItems([message({ id: 'b', senderId: 'u3', createdAt: '2026-12-15T10:05:00' }), message({ id: 'a', senderId: 'u3', createdAt: '2026-12-15T10:00:00' })], { group: true });
    expect(sameDay.flatMap((i) => (i.kind === 'message' ? [i.showSender] : []))).toEqual([false, true]);
  });

  it('zeigt in Zweier-Unterhaltungen nie Absendernamen', () => {
    expect(buildThreadItems(messages, { group: false }).every((i) => i.kind === 'day' || !i.showSender)).toBe(true);
  });

  it('ist ohne Nachrichten leer', () => {
    expect(buildThreadItems([], { group: true })).toEqual([]);
  });
});
