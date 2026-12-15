import type { InfiniteData } from '@tanstack/react-query';
import { z } from 'zod';

import { toDateOnly } from '@/lib/format';

/** Längste Nachricht; das Web setzt in seinem Eingabefeld keine harte Grenze, die Datenbank auch nicht: dies ist ein sinnvoller Rahmen. */
export const MESSAGE_MAX_LENGTH = 2000;

/** Nachrichten pro Seite beim Blättern in einer Unterhaltung. */
export const MESSAGES_PAGE_SIZE = 30;

/** Nachrichtenarten der Datenbank (`message_type`). Unbekannte Werte erscheinen als `unsupported`. */
export const MESSAGE_TYPES = ['text', 'image', 'voice', 'location', 'gear_reference', 'gear_trade', 'trip_invitation'] as const;
export type KnownMessageType = (typeof MESSAGE_TYPES)[number];
export type MessageType = KnownMessageType | 'unsupported';

export function toMessageType(value: unknown): MessageType {
  return (MESSAGE_TYPES as readonly unknown[]).includes(value) ? (value as KnownMessageType) : 'unsupported';
}

/** Meldegründe der Tabelle `user_reports` (Enum `report_reason`). */
export const USER_REPORT_REASONS = ['spam', 'harassment', 'inappropriate_content', 'other'] as const;
export type UserReportReason = (typeof USER_REPORT_REASONS)[number];

/** Warum eine Aktion der Nachrichten abgelehnt wurde. */
export type MessagingErrorKind = 'not_allowed';

export class MessagingError extends Error {
  constructor(public readonly kind: MessagingErrorKind) {
    super(kind);
    this.name = 'MessagingError';
  }
}

// ---------------------------------------------------------------------------
// Unterhaltungen
// ---------------------------------------------------------------------------

export interface Participant {
  id: string;
  name: string | null;
  avatar: string | null;
  role: 'admin' | 'member';
}

export interface LastMessage {
  id: string;
  content: string | null;
  type: MessageType;
  senderId: string | null;
  senderName: string | null;
  createdAt: string;
}

export interface Conversation {
  id: string;
  type: 'direct' | 'group';
  name: string | null;
  updatedAt: string;
  muted: boolean;
  archived: boolean;
  unread: number;
  lastMessage: LastMessage | null;
  participants: Participant[];
}

const participantSchema = z.object({
  id: z.string(),
  display_name: z.string().nullish(),
  avatar_url: z.string().nullish(),
  role: z.string().nullish(),
});

const lastMessageSchema = z.object({
  id: z.string(),
  content: z.string().nullish(),
  message_type: z.string().nullish(),
  sender_id: z.string().nullish(),
  sender_name: z.string().nullish(),
  created_at: z.string(),
});

const conversationRowSchema = z.object({
  conv_id: z.string(),
  conv_type: z.string(),
  conv_name: z.string().nullish(),
  conv_updated_at: z.string(),
  is_muted: z.boolean().nullish(),
  is_archived: z.boolean().nullish(),
  unread_count: z.number().nullish(),
  last_message: lastMessageSchema.nullish(),
  participants: z.array(participantSchema).nullish(),
});

/** Zeilen von `get_user_conversations`. Unlesbare Zeilen fallen weg, statt die ganze Liste zu verwerfen. */
export function mapConversationRows(rows: unknown): Conversation[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row): Conversation[] => {
    const parsed = conversationRowSchema.safeParse(row);
    if (!parsed.success) return [];
    const c = parsed.data;
    return [
      {
        id: c.conv_id,
        type: c.conv_type === 'group' ? 'group' : 'direct',
        name: c.conv_name?.trim() || null,
        updatedAt: c.conv_updated_at,
        muted: c.is_muted ?? false,
        archived: c.is_archived ?? false,
        unread: Math.max(0, c.unread_count ?? 0),
        lastMessage: c.last_message
          ? {
              id: c.last_message.id,
              content: c.last_message.content ?? null,
              type: toMessageType(c.last_message.message_type),
              senderId: c.last_message.sender_id ?? null,
              senderName: c.last_message.sender_name ?? null,
              createdAt: c.last_message.created_at,
            }
          : null,
        participants: (c.participants ?? []).map((p) => ({ id: p.id, name: p.display_name?.trim() || null, avatar: p.avatar_url ?? null, role: p.role === 'admin' ? 'admin' : 'member' })),
      },
    ];
  });
}

/** Die anderen Teilnehmer einer Unterhaltung. */
export function othersOf(conversation: Conversation, myId: string): Participant[] {
  return conversation.participants.filter((p) => p.id !== myId);
}

/** Der Gesprächspartner einer Zweier-Unterhaltung; null bei Gruppen oder wenn sein Profil nicht mehr besteht. */
export function directPartner(conversation: Conversation, myId: string): Participant | null {
  return conversation.type === 'direct' ? (othersOf(conversation, myId)[0] ?? null) : null;
}

/** Titel einer Unterhaltung: der Name des Gegenübers, bei Gruppen der Gruppenname oder die Namen der anderen. Null, wenn nichts bekannt ist. */
export function conversationName(conversation: Conversation, myId: string): string | null {
  if (conversation.type === 'direct') return directPartner(conversation, myId)?.name ?? null;
  if (conversation.name) return conversation.name;
  const names = othersOf(conversation, myId).flatMap((p) => (p.name ? [p.name] : []));
  return names.length > 0 ? names.join(', ') : null;
}

/** Neueste zuerst, so wie der Server sie liefert (`updated_at` fällt mit jeder Nachricht). */
export function sortConversations(conversations: Conversation[]): Conversation[] {
  return [...conversations].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Summe der ungelesenen Nachrichten in Unterhaltungen, die nicht stummgeschaltet sind (wie das Web). */
export function totalUnread(conversations: Conversation[]): number {
  return conversations.reduce((sum, c) => (c.muted ? sum : sum + c.unread), 0);
}

// ---------------------------------------------------------------------------
// Nachrichten
// ---------------------------------------------------------------------------

export type MessageStatus = 'sent' | 'sending' | 'failed';

export interface Message {
  id: string;
  conversationId: string;
  senderId: string | null;
  content: string | null;
  type: MessageType;
  mediaUrl: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  /** `sending` und `failed` gibt es nur lokal, bis der Server die Nachricht bestätigt hat. */
  status: MessageStatus;
}

export const MESSAGE_COLUMNS = 'id, conversation_id, sender_id, content, message_type, media_url, metadata, deletion_state, created_at';

const messageRowSchema = z.object({
  id: z.string(),
  conversation_id: z.string(),
  sender_id: z.string().nullish(),
  content: z.string().nullish(),
  message_type: z.string().nullish(),
  media_url: z.string().nullish(),
  metadata: z.unknown().nullish(),
  created_at: z.string(),
});

export function mapMessageRow(row: unknown): Message | null {
  const parsed = messageRowSchema.safeParse(row);
  if (!parsed.success) return null;
  const m = parsed.data;
  const metadata = m.metadata && typeof m.metadata === 'object' && !Array.isArray(m.metadata) ? (m.metadata as Record<string, unknown>) : {};
  return {
    id: m.id,
    conversationId: m.conversation_id,
    senderId: m.sender_id ?? null,
    content: m.content ?? null,
    type: toMessageType(m.message_type),
    mediaUrl: m.media_url ?? null,
    metadata,
    createdAt: m.created_at,
    status: 'sent',
  };
}

export type MessageInput = { ok: true; content: string } | { ok: false; error: 'empty' | 'tooLong' };

/** Prüft den Text vor dem Senden: nicht leer, nicht zu lang (in Zeichen, nicht in UTF-16-Einheiten). */
export function parseMessageInput(text: string): MessageInput {
  const content = text.trim();
  if (content === '') return { ok: false, error: 'empty' };
  if (Array.from(content).length > MESSAGE_MAX_LENGTH) return { ok: false, error: 'tooLong' };
  return { ok: true, content };
}

/** Hinweistext zu einer Nachricht, die kein Text ist (Vorschau in der Liste, Platzhalter in der Blase). */
export function typeLabelKey(type: MessageType): 'image' | 'voice' | 'location' | 'gear_reference' | 'gear_trade' | 'trip_invitation' | 'unsupported' | null {
  return type === 'text' ? null : type;
}

// ---------------------------------------------------------------------------
// Zwischenspeicher der Unterhaltung (neueste Nachricht zuerst, Seiten per Zeitstempel)
// ---------------------------------------------------------------------------

export interface MessagesPage {
  messages: Message[];
  /** Zeitstempel der ältesten Nachricht dieser Seite, wenn es noch ältere geben kann. */
  nextCursor: string | null;
}

export type MessagesData = InfiniteData<MessagesPage, string | null>;

function mapPages(data: MessagesData, fn: (messages: Message[]) => Message[]): MessagesData {
  return { ...data, pages: data.pages.map((page) => ({ ...page, messages: fn(page.messages) })) };
}

/** Alle Nachrichten, neueste zuerst, ohne Doppelte (Seiten können sich durch neue Nachrichten überlappen). */
export function flattenMessages(data: MessagesData | undefined): Message[] {
  if (!data) return [];
  const seen = new Set<string>();
  const result: Message[] = [];
  for (const page of data.pages) {
    for (const message of page.messages) {
      if (seen.has(message.id)) continue;
      seen.add(message.id);
      result.push(message);
    }
  }
  return result;
}

/** Fügt eine neue Nachricht vorn ein. Ist sie schon da (z. B. durch Echtzeit), bleibt alles wie es ist. */
export function addMessage(data: MessagesData | undefined, message: Message): MessagesData {
  if (!data) return { pages: [{ messages: [message], nextCursor: null }], pageParams: [null] };
  if (data.pages.some((page) => page.messages.some((m) => m.id === message.id))) return data;
  const [first, ...rest] = data.pages;
  return { ...data, pages: [{ ...first, messages: [message, ...(first?.messages ?? [])] }, ...rest] };
}

/** Ersetzt die lokale Nachricht durch die vom Server bestätigte. Kam diese schon per Echtzeit, entfällt die lokale. */
export function replaceMessage(data: MessagesData | undefined, tempId: string, saved: Message): MessagesData {
  if (!data) return addMessage(undefined, saved);
  const alreadyThere = data.pages.some((page) => page.messages.some((m) => m.id === saved.id));
  return mapPages(data, (messages) => (alreadyThere ? messages.filter((m) => m.id !== tempId) : messages.map((m) => (m.id === tempId ? saved : m))));
}

export function patchMessage(data: MessagesData | undefined, id: string, patch: Partial<Message>): MessagesData | undefined {
  return data ? mapPages(data, (messages) => messages.map((m) => (m.id === id ? { ...m, ...patch } : m))) : data;
}

export function removeMessage(data: MessagesData | undefined, id: string): MessagesData | undefined {
  return data ? mapPages(data, (messages) => messages.filter((m) => m.id !== id)) : data;
}

let pendingCounter = 0;
/** Kennung für eine Nachricht, die noch nicht gespeichert ist. */
export function newPendingId(): string {
  pendingCounter += 1;
  return `pending-${Date.now()}-${pendingCounter}`;
}

export function isPendingId(id: string): boolean {
  return id.startsWith('pending-');
}

// ---------------------------------------------------------------------------
// Darstellung der Unterhaltung
// ---------------------------------------------------------------------------

export type ThreadItem =
  | { kind: 'message'; key: string; message: Message; /** Name des Absenders über der Nachricht (nur in Gruppen, wenn der Absender wechselt). */ showSender: boolean }
  | { kind: 'day'; key: string; date: string };

/**
 * Listeneinträge für die umgekehrte Liste (neueste zuerst): Nachrichten mit Tagestrennern. Der Trenner steht hinter der ältesten
 * Nachricht eines Tages, also optisch darüber. In Gruppen steht der Name des Absenders über der ersten Nachricht eines Blocks.
 */
export function buildThreadItems(messages: Message[], options: { group: boolean }): ThreadItem[] {
  const items: ThreadItem[] = [];
  messages.forEach((message, index) => {
    const older = messages[index + 1];
    const sameSenderAsOlder = older !== undefined && older.senderId === message.senderId && toDateOnly(new Date(older.createdAt)) === toDateOnly(new Date(message.createdAt));
    items.push({ kind: 'message', key: message.id, message, showSender: options.group && !sameSenderAsOlder });
    if (older === undefined || toDateOnly(new Date(older.createdAt)) !== toDateOnly(new Date(message.createdAt))) {
      items.push({ kind: 'day', key: `day-${toDateOnly(new Date(message.createdAt))}`, date: message.createdAt });
    }
  });
  return items;
}
