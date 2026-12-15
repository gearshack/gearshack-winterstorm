import { notification, notificationRow } from '@/test/social-fixtures';

import {
  countUnread,
  mapNotificationRows,
  markAllRead,
  markRead,
  notificationIcon,
  notificationKind,
  notificationTarget,
  removeNotification,
} from '../notifications';

describe('notificationKind', () => {
  it('ordnet die Arten des Webs zu', () => {
    expect(notificationKind('friend_request')).toBe('friend_request');
    expect(notificationKind('friend_request_accepted')).toBe('friend_accepted');
    expect(notificationKind('message_received')).toBe('message');
    expect(notificationKind('loadout_comment')).toBe('comment');
    expect(notificationKind('gear_trade')).toBe('trade');
    expect(notificationKind('offer_received')).toBe('offer');
    expect(notificationKind('gear_enrichment')).toBe('enrichment');
  });

  it('fasst Familien zusammen und behandelt Unbekanntes als Systemmeldung', () => {
    expect(notificationKind('shakedown_badge')).toBe('shakedown');
    expect(notificationKind('shakedown_feedback')).toBe('shakedown');
    expect(notificationKind('merchant_approved')).toBe('merchant');
    expect(notificationKind('merchant_suspended')).toBe('merchant');
    expect(notificationKind('system')).toBe('system');
    expect(notificationKind('etwas_neues')).toBe('system');
  });

  it('hat für jede Art ein Symbol', () => {
    const kinds = ['friend_request', 'friend_accepted', 'message', 'comment', 'trade', 'offer', 'enrichment', 'shakedown', 'merchant', 'system'] as const;
    for (const kind of kinds) expect(typeof notificationIcon(kind)).toBe('string');
  });
});

describe('mapNotificationRows', () => {
  it('wandelt Zeilen um und behält die Reihenfolge', () => {
    const list = mapNotificationRows([notificationRow({ id: 'a', type: 'message_received' }), notificationRow({ id: 'b', is_read: true })]);
    expect(list.map((n) => n.id)).toEqual(['a', 'b']);
    expect(list[0]).toMatchObject({ kind: 'message', isRead: false, message: 'Welcome to Gearshack', createdAt: '2026-12-15T10:00:00Z' });
    expect(list[1].isRead).toBe(true);
  });

  it('übernimmt fehlende Angaben mit Standardwerten', () => {
    const [n] = mapNotificationRows([{ id: 'a', type: 'system', message: 'Hi' }]);
    expect(n).toMatchObject({ referenceType: null, referenceId: null, isRead: false, createdAt: '' });
  });

  it('lässt unlesbare Zeilen und Nicht-Listen weg', () => {
    expect(mapNotificationRows([{ id: 1 }, null, notificationRow()])).toHaveLength(1);
    expect(mapNotificationRows(null)).toEqual([]);
    expect(mapNotificationRows({})).toEqual([]);
  });
});

describe('notificationTarget', () => {
  it('führt Freundschaften zur Freundesliste und Nachrichten zur Nachrichtenliste', () => {
    expect(notificationTarget(notification({ kind: 'friend_request' }))).toEqual({ type: 'route', href: '/community/friends' });
    expect(notificationTarget(notification({ kind: 'friend_accepted' }))).toEqual({ type: 'route', href: '/community/friends' });
    expect(notificationTarget(notification({ kind: 'message' }))).toEqual({ type: 'route', href: '/community/messages' });
  });

  it('öffnet Kommentare zu geteilten Packlisten im Web über die Kennung in reference_type', () => {
    expect(notificationTarget(notification({ kind: 'comment', referenceType: '9f301f7c-bce1-471f-9538-a741427fab14' }))).toEqual({ type: 'web', path: '/shakedown/9f301f7c-bce1-471f-9538-a741427fab14' });
  });

  it('öffnet keine Kennung mit Sonderzeichen (Schutz vor Pfadtricks)', () => {
    expect(notificationTarget(notification({ kind: 'comment', referenceType: '../admin' }))).toBeNull();
    expect(notificationTarget(notification({ kind: 'comment', referenceType: 'a b' }))).toBeNull();
    expect(notificationTarget(notification({ kind: 'comment', referenceType: null }))).toBeNull();
  });

  it('öffnet ein Angebot über die Kennung in reference_id', () => {
    const id = '6b1d9f0e-1c1c-4a0e-9d6a-0f2f6a7d1b11';
    expect(notificationTarget(notification({ kind: 'offer', referenceId: id }))).toEqual({ type: 'route', href: `/settings/offers/${id}` });
  });

  it('öffnet kein Angebot ohne oder mit unbrauchbarer Kennung (Schutz vor Pfadtricks)', () => {
    expect(notificationTarget(notification({ kind: 'offer', referenceId: null }))).toBeNull();
    expect(notificationTarget(notification({ kind: 'offer', referenceId: '../blocked' }))).toBeNull();
    expect(notificationTarget(notification({ kind: 'offer', referenceId: 'abc' }))).toBeNull();
    expect(notificationTarget(notification({ kind: 'offer', referenceId: 'a/b/c/d/e/f/g/h' }))).toBeNull();
  });

  it('hat für alles andere kein Ziel', () => {
    expect(notificationTarget(notification({ kind: 'system' }))).toBeNull();
    expect(notificationTarget(notification({ kind: 'enrichment' }))).toBeNull();
    expect(notificationTarget(notification({ kind: 'merchant' }))).toBeNull();
  });
});

describe('Änderungen am Stand', () => {
  const list = [notification({ id: 'a' }), notification({ id: 'b', isRead: true }), notification({ id: 'c' })];

  it('zählt Ungelesene', () => {
    expect(countUnread(list)).toBe(2);
    expect(countUnread([])).toBe(0);
  });

  it('markiert eine als gelesen, ohne die Liste zu verändern', () => {
    const next = markRead(list, 'a');
    expect(next.map((n) => n.isRead)).toEqual([true, true, false]);
    expect(list[0].isRead).toBe(false);
  });

  it('markiert alle als gelesen und lässt gelesene unverändert', () => {
    const next = markAllRead(list);
    expect(countUnread(next)).toBe(0);
    expect(next[1]).toBe(list[1]);
  });

  it('entfernt eine Benachrichtigung', () => {
    expect(removeNotification(list, 'b').map((n) => n.id)).toEqual(['a', 'c']);
  });
});
