import { z } from 'zod';

import type { IconName } from '@/components/ui/icon';

/** Wie viele Benachrichtigungen die App lädt (neueste zuerst). */
export const NOTIFICATIONS_LIMIT = 100;

export const NOTIFICATION_COLUMNS = 'id, type, reference_type, reference_id, message, is_read, created_at';

/** Gruppen der Benachrichtigungsarten des Webs (`notifications.type`); alles Unbekannte gilt als Systemmeldung. */
export type NotificationKind = 'friend_request' | 'friend_accepted' | 'message' | 'comment' | 'trade' | 'offer' | 'enrichment' | 'shakedown' | 'merchant' | 'system';

export interface AppNotification {
  id: string;
  type: string;
  kind: NotificationKind;
  referenceType: string | null;
  referenceId: string | null;
  /** Text, wie ihn der Server geschrieben hat (meist Englisch). */
  message: string;
  isRead: boolean;
  /** ISO-Zeitpunkt; leer, wenn der Server keinen lieferte. */
  createdAt: string;
}

export function notificationKind(type: string): NotificationKind {
  switch (type) {
    case 'friend_request':
      return 'friend_request';
    case 'friend_request_accepted':
      return 'friend_accepted';
    case 'message_received':
      return 'message';
    case 'loadout_comment':
      return 'comment';
    case 'gear_trade':
      return 'trade';
    case 'offer_received':
      return 'offer';
    case 'gear_enrichment':
      return 'enrichment';
    default:
      if (type.startsWith('shakedown')) return 'shakedown';
      if (type.startsWith('merchant')) return 'merchant';
      return 'system';
  }
}

const ICONS: Record<NotificationKind, IconName> = {
  friend_request: 'friends',
  friend_accepted: 'friends',
  message: 'messages',
  comment: 'comment',
  trade: 'gear',
  offer: 'offer',
  enrichment: 'star',
  shakedown: 'loadout',
  merchant: 'offer',
  system: 'bell',
};

export function notificationIcon(kind: NotificationKind): IconName {
  return ICONS[kind];
}

const rowSchema = z.object({
  id: z.string(),
  type: z.string(),
  reference_type: z.string().nullish(),
  reference_id: z.string().nullish(),
  message: z.string(),
  is_read: z.boolean().nullish(),
  created_at: z.string().nullish(),
});

/** Wandelt Zeilen aus `notifications` um; unlesbare Zeilen fallen weg. Die Reihenfolge bleibt die der Abfrage. */
export function mapNotificationRows(rows: unknown): AppNotification[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row): AppNotification[] => {
    const parsed = rowSchema.safeParse(row);
    if (!parsed.success) return [];
    const n = parsed.data;
    return [
      {
        id: n.id,
        type: n.type,
        kind: notificationKind(n.type),
        referenceType: n.reference_type ?? null,
        referenceId: n.reference_id ?? null,
        message: n.message,
        isRead: n.is_read ?? false,
        createdAt: n.created_at ?? '',
      },
    ];
  });
}

export function countUnread(list: readonly AppNotification[]): number {
  return list.filter((n) => !n.isRead).length;
}

/** Wohin eine Benachrichtigung beim Antippen führt: ein Bildschirm der App, eine Seite im Web oder nirgendwohin. */
export type NotificationTarget = { type: 'route'; href: '/community/friends' | '/community/messages' | `/settings/offers/${string}` } | { type: 'web'; path: string } | null;

/** Freigabe-Kennung eines geteilten Packlisten-Kommentars: das Web erlaubt Buchstaben, Ziffern und Bindestriche. */
const SHARE_TOKEN = /^[a-zA-Z0-9-]+$/;

/** Kennungen von Angeboten sind UUIDs; alles andere wird nicht in einen Pfad eingesetzt. */
const OFFER_ID = /^[0-9a-fA-F-]{8,64}$/;

export function notificationTarget(n: AppNotification): NotificationTarget {
  switch (n.kind) {
    case 'friend_request':
    case 'friend_accepted':
      return { type: 'route', href: '/community/friends' };
    case 'message':
      return { type: 'route', href: '/community/messages' };
    case 'offer':
      // Das Web öffnet die Angebotsliste mit der Kennung des Angebots in `reference_id`; die App springt gleich zum Angebot.
      return n.referenceId && OFFER_ID.test(n.referenceId) ? { type: 'route', href: `/settings/offers/${n.referenceId}` } : null;
    case 'comment':
      // Das Web legt die Kennung der geteilten Packliste in `reference_type` ab (nicht in `reference_id`).
      return n.referenceType && SHARE_TOKEN.test(n.referenceType) ? { type: 'web', path: `/shakedown/${n.referenceType}` } : null;
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Änderungen am zwischengespeicherten Stand (für sofortige Anzeige)
// ---------------------------------------------------------------------------

export function markRead(list: readonly AppNotification[], id: string): AppNotification[] {
  return list.map((n) => (n.id === id ? { ...n, isRead: true } : n));
}

export function markAllRead(list: readonly AppNotification[]): AppNotification[] {
  return list.map((n) => (n.isRead ? n : { ...n, isRead: true }));
}

export function removeNotification(list: readonly AppNotification[], id: string): AppNotification[] {
  return list.filter((n) => n.id !== id);
}
