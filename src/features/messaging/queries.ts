import { useInfiniteQuery, useMutation, useQuery, useQueryClient, keepPreviousData, type QueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { z } from 'zod';

import { useUserId } from '@/features/auth/use-user-id';
import { supabase } from '@/lib/supabase/client';

import {
  addMessage,
  mapConversationRows,
  mapMessageRow,
  MESSAGE_COLUMNS,
  MessagingError,
  MESSAGES_PAGE_SIZE,
  newPendingId,
  patchMessage,
  removeMessage,
  replaceMessage,
  type Conversation,
  type Message,
  type MessagesData,
  type MessagesPage,
  type UserReportReason,
} from './messaging';

export const messagingKeys = {
  all: (userId: string) => ['messaging', userId] as const,
  conversations: (userId: string) => ['messaging', userId, 'conversations'] as const,
  messages: (userId: string, conversationId: string) => ['messaging', userId, 'messages', conversationId] as const,
  unread: (userId: string) => ['messaging', userId, 'unread'] as const,
  userSearch: (userId: string, query: string) => ['messaging', userId, 'user-search', query] as const,
};

// ---------------------------------------------------------------------------
// Unterhaltungen
// ---------------------------------------------------------------------------

/**
 * Alle Unterhaltungen des Nutzers (auch archivierte, die Anzeige filtert). `get_user_conversations` liefert Teilnehmer und letzte
 * Nachricht in einer Abfrage; die Funktion prüft selbst, dass nur die eigene Kennung angefragt wird.
 */
export function useConversations(enabled = true) {
  const userId = useUserId();
  return useQuery({
    queryKey: messagingKeys.conversations(userId),
    enabled,
    queryFn: async (): Promise<Conversation[]> => {
      const { data, error } = await supabase.rpc('get_user_conversations', { p_user_id: userId, p_include_archived: true });
      if (error) throw error;
      return mapConversationRows(data);
    },
  });
}

/** Summe der ungelesenen Nachrichten für das Zeichen am Tab (ohne stummgeschaltete Unterhaltungen). */
export function useUnreadTotal(enabled: boolean): number {
  const userId = useUserId();
  const { data } = useQuery({
    queryKey: messagingKeys.unread(userId),
    enabled,
    queryFn: async (): Promise<number> => {
      const { data: rows, error } = await supabase.from('conversation_participants').select('unread_count').eq('user_id', userId).eq('is_muted', false);
      if (error) throw error;
      return (rows ?? []).reduce((sum, row) => sum + (typeof row.unread_count === 'number' ? row.unread_count : 0), 0);
    },
    staleTime: 15_000,
  });
  return enabled ? (data ?? 0) : 0;
}

export type ConversationFlag = { is_muted: boolean } | { is_archived: boolean };

/** Stummschalten und Archivieren (Spalten der eigenen Teilnahme); die Liste folgt sofort und kehrt bei einem Fehler zurück. */
export function useSetConversationFlag() {
  const userId = useUserId();
  const client = useQueryClient();
  const key = messagingKeys.conversations(userId);
  return useMutation({
    mutationFn: async ({ conversationId, flag }: { conversationId: string; flag: ConversationFlag }): Promise<void> => {
      const { error } = await supabase.from('conversation_participants').update(flag).eq('conversation_id', conversationId).eq('user_id', userId);
      if (error) throw error;
    },
    onMutate: async ({ conversationId, flag }) => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<Conversation[]>(key);
      client.setQueryData<Conversation[]>(key, (current) =>
        current?.map((c) => (c.id === conversationId ? { ...c, muted: 'is_muted' in flag ? flag.is_muted : c.muted, archived: 'is_archived' in flag ? flag.is_archived : c.archived } : c)),
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) client.setQueryData(key, context.previous);
    },
    onSettled: () => {
      void client.invalidateQueries({ queryKey: key });
      void client.invalidateQueries({ queryKey: messagingKeys.unread(userId) });
    },
  });
}

/** Markiert eine Unterhaltung als gelesen (Funktion `reset_unread_count`, setzt auch `last_read_at`). */
export function useMarkConversationRead() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (conversationId: string): Promise<void> => {
      const { error } = await supabase.rpc('reset_unread_count', { p_conversation_id: conversationId, p_user_id: userId });
      if (error) throw error;
    },
    onSuccess: (_void, conversationId) => {
      client.setQueryData<Conversation[]>(messagingKeys.conversations(userId), (current) => current?.map((c) => (c.id === conversationId ? { ...c, unread: 0 } : c)));
      void client.invalidateQueries({ queryKey: messagingKeys.unread(userId) });
    },
  });
}

// ---------------------------------------------------------------------------
// Nachrichten
// ---------------------------------------------------------------------------

/** Nachrichten einer Unterhaltung, neueste zuerst, seitenweise nach Zeitstempel (stabil auch wenn neue Nachrichten eintreffen). */
export function useMessages(conversationId: string) {
  const userId = useUserId();
  return useInfiniteQuery<MessagesPage, Error, MessagesData, ReturnType<typeof messagingKeys.messages>, string | null>({
    queryKey: messagingKeys.messages(userId, conversationId),
    initialPageParam: null,
    queryFn: async ({ pageParam }): Promise<MessagesPage> => {
      let query = supabase.from('messages').select(MESSAGE_COLUMNS).eq('conversation_id', conversationId).neq('deletion_state', 'deleted_for_all');
      if (pageParam) query = query.lt('created_at', pageParam);
      const { data, error } = await query.order('created_at', { ascending: false }).limit(MESSAGES_PAGE_SIZE);
      if (error) throw error;
      const messages = (data ?? []).flatMap((row) => mapMessageRow(row) ?? []);
      const oldest = messages.at(-1);
      return { messages, nextCursor: (data ?? []).length >= MESSAGES_PAGE_SIZE && oldest ? oldest.createdAt : null };
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export interface SendVariables {
  content: string;
  /** Kennung der lokalen Nachricht; beim erneuten Senden dieselbe. */
  tempId?: string;
  /** Gesprächspartner einer Zweier-Unterhaltung: Vor dem Senden prüft die Datenbank, ob Sperre oder Privatsphäre es erlauben. */
  recipientId?: string | null;
}

/**
 * Sendet eine Textnachricht. Sie erscheint sofort (Status `sending`), wird bei Erfolg durch die gespeicherte ersetzt und bleibt bei
 * einem Fehler mit Status `failed` stehen, damit man sie erneut senden oder verwerfen kann.
 */
export function useSendMessage(conversationId: string) {
  const userId = useUserId();
  const client = useQueryClient();
  const key = messagingKeys.messages(userId, conversationId);
  return useMutation({
    mutationFn: async ({ content, recipientId }: SendVariables): Promise<Message> => {
      if (recipientId) {
        const { data: allowed, error: checkError } = await supabase.rpc('can_message_user', { p_sender_id: userId, p_recipient_id: recipientId });
        if (checkError) throw checkError;
        if (allowed === false) throw new MessagingError('not_allowed');
      }
      const { data, error } = await supabase.from('messages').insert({ conversation_id: conversationId, sender_id: userId, content, message_type: 'text' }).select(MESSAGE_COLUMNS).single();
      if (error) throw error;
      const saved = mapMessageRow(data);
      if (!saved) throw new Error('invalid message row');
      return saved;
    },
    onMutate: async (variables: SendVariables) => {
      await client.cancelQueries({ queryKey: key });
      const tempId = variables.tempId ?? newPendingId();
      const existing = client.getQueryData<MessagesData>(key);
      const exists = existing?.pages.some((page) => page.messages.some((m) => m.id === tempId));
      if (exists) {
        client.setQueryData<MessagesData | undefined>(key, (current) => patchMessage(current, tempId, { status: 'sending' }));
      } else {
        const local: Message = { id: tempId, conversationId, senderId: userId, content: variables.content, type: 'text', mediaUrl: null, metadata: {}, createdAt: new Date().toISOString(), status: 'sending' };
        client.setQueryData<MessagesData | undefined>(key, (current) => addMessage(current, local));
      }
      return { tempId };
    },
    onSuccess: (saved, _variables, context) => {
      client.setQueryData<MessagesData | undefined>(key, (current) => replaceMessage(current, context.tempId, saved));
      void client.invalidateQueries({ queryKey: messagingKeys.conversations(userId) });
    },
    onError: (_error, _variables, context) => {
      if (context) client.setQueryData<MessagesData | undefined>(key, (current) => patchMessage(current, context.tempId, { status: 'failed' }));
    },
  });
}

/** Entfernt eine lokal gescheiterte Nachricht aus der Anzeige. */
export function discardPendingMessage(client: QueryClient, userId: string, conversationId: string, id: string): void {
  client.setQueryData<MessagesData | undefined>(messagingKeys.messages(userId, conversationId), (current) => removeMessage(current, id));
}

/**
 * Löscht eine Nachricht. "Für mich": Eintrag in `message_deletions`. "Für alle": nur eigene Nachrichten, `deletion_state` wird
 * `deleted_for_all` (danach ist sie für niemanden mehr lesbar, deshalb ohne Rückgabe der Zeile).
 */
export function useDeleteMessage(conversationId: string) {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ messageId, forAll }: { messageId: string; forAll: boolean }): Promise<void> => {
      if (forAll) {
        const { error } = await supabase.from('messages').update({ deletion_state: 'deleted_for_all' }).eq('id', messageId).eq('sender_id', userId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('message_deletions').insert({ message_id: messageId, user_id: userId });
        if (error && (error as { code?: string }).code !== '23505') throw error;
      }
    },
    onSuccess: (_void, { messageId }) => {
      client.setQueryData<MessagesData | undefined>(messagingKeys.messages(userId, conversationId), (current) => removeMessage(current, messageId));
      void client.invalidateQueries({ queryKey: messagingKeys.conversations(userId) });
    },
  });
}

// ---------------------------------------------------------------------------
// Neue Unterhaltung
// ---------------------------------------------------------------------------

export interface FoundUser {
  id: string;
  name: string;
  avatar: string | null;
  canMessage: boolean;
}

const foundUserSchema = z.object({ id: z.string(), display_name: z.string().nullish(), avatar_url: z.string().nullish(), can_message: z.boolean().nullish() });

/** Mindestlänge der Suche; kürzere Eingaben fragen den Server nicht. */
export const USER_SEARCH_MIN_LENGTH = 2;

/** Sucht auffindbare Nutzer nach Namen (`search_users_with_block_status`; die Funktion meldet auch, ob man ihnen schreiben darf). */
export function useUserSearch(query: string) {
  const userId = useUserId();
  const term = query.trim();
  return useQuery({
    queryKey: messagingKeys.userSearch(userId, term),
    enabled: Array.from(term).length >= USER_SEARCH_MIN_LENGTH,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<FoundUser[]> => {
      const { data, error } = await supabase.rpc('search_users_with_block_status', { p_query: term, p_current_user_id: userId, p_limit: 20 });
      if (error) throw error;
      return (Array.isArray(data) ? data : []).flatMap((row): FoundUser[] => {
        const parsed = foundUserSchema.safeParse(row);
        return parsed.success ? [{ id: parsed.data.id, name: parsed.data.display_name?.trim() || '–', avatar: parsed.data.avatar_url ?? null, canMessage: parsed.data.can_message ?? false }] : [];
      });
    },
  });
}

/** Öffnet die Unterhaltung mit einem Nutzer oder legt sie an. Vorher prüft die Datenbank, ob Sperre und Privatsphäre es erlauben. */
export function useStartConversation() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (recipientId: string): Promise<string> => {
      const { data: allowed, error: checkError } = await supabase.rpc('can_message_user', { p_sender_id: userId, p_recipient_id: recipientId });
      if (checkError) throw checkError;
      if (allowed !== true) throw new MessagingError('not_allowed');
      const { data, error } = await supabase.rpc('get_or_create_direct_conversation', { p_user1: userId, p_user2: recipientId });
      if (error) throw error;
      if (typeof data !== 'string') throw new Error('no conversation id');
      return data;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: messagingKeys.conversations(userId) }),
  });
}

// ---------------------------------------------------------------------------
// Melden
// ---------------------------------------------------------------------------

/** Meldet einen Nutzer, optional mit einer bestimmten Nachricht (Tabelle `user_reports`). */
export function useReportUser() {
  const userId = useUserId();
  return useMutation({
    mutationFn: async ({ reportedUserId, messageId, reason }: { reportedUserId: string; messageId?: string | null; reason: UserReportReason }): Promise<void> => {
      const { error } = await supabase.from('user_reports').insert({ reporter_id: userId, reported_user_id: reportedUserId, message_id: messageId ?? null, reason });
      if (error) throw error;
    },
  });
}

// ---------------------------------------------------------------------------
// Echtzeit
// ---------------------------------------------------------------------------

/**
 * Hält Liste, Unterhaltungen und Zeichen am Tab aktuell: Supabase Realtime meldet neue und geänderte Nachrichten (nur solche, die
 * die Zeilenregeln dem Nutzer zeigen) und Änderungen an der eigenen Teilnahme (ungelesen, stumm). Jede Meldung lädt neu, statt
 * den Inhalt der Meldung zu übernehmen: so bleibt die Reihenfolge und die Löschlogik beim Server.
 */
export function useMessagingRealtime(enabled: boolean): void {
  const userId = useUserId();
  const client = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    const refresh = (conversationId?: string) => {
      void client.invalidateQueries({ queryKey: messagingKeys.conversations(userId) });
      void client.invalidateQueries({ queryKey: messagingKeys.unread(userId) });
      if (conversationId) void client.invalidateQueries({ queryKey: messagingKeys.messages(userId, conversationId) });
    };
    const channel = supabase
      .channel(`messaging:${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, (payload) => {
        const row = (payload.new ?? payload.old) as { conversation_id?: unknown } | null;
        refresh(typeof row?.conversation_id === 'string' ? row.conversation_id : undefined);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'conversation_participants', filter: `user_id=eq.${userId}` }, () => refresh())
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [enabled, userId, client]);
}
