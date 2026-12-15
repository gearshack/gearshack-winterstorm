import type { Conversation, Message, Participant } from '@/features/messaging/messaging';

export function participant(overrides: Partial<Participant> = {}): Participant {
  return { id: 'u2', name: 'Mira Berg', avatar: null, role: 'member', ...overrides };
}

/** Zweier-Unterhaltung zwischen "me" (u1) und Mira (u2), wie die App sie nach dem Einlesen kennt. */
export function conversation(overrides: Partial<Conversation> = {}): Conversation {
  return {
    id: 'c1',
    type: 'direct',
    name: null,
    updatedAt: '2026-12-15T10:00:00Z',
    muted: false,
    archived: false,
    unread: 0,
    lastMessage: { id: 'm1', content: 'Hallo!', type: 'text', senderId: 'u2', senderName: 'Mira Berg', createdAt: '2026-12-15T10:00:00Z' },
    participants: [participant({ id: 'u1', name: 'Jyn Berg' }), participant()],
    ...overrides,
  };
}

export function message(overrides: Partial<Message> = {}): Message {
  return {
    id: 'm1',
    conversationId: 'c1',
    senderId: 'u2',
    content: 'Hallo!',
    type: 'text',
    mediaUrl: null,
    metadata: {},
    createdAt: '2026-12-15T10:00:00Z',
    status: 'sent',
    ...overrides,
  };
}

/** Zeile von `get_user_conversations`, wie sie von Supabase kommt. */
export function conversationRow(overrides: Record<string, unknown> = {}) {
  return {
    conversation_id: 'c1',
    role: 'member',
    is_muted: false,
    is_archived: false,
    unread_count: 2,
    last_read_at: null,
    conv_id: 'c1',
    conv_type: 'direct',
    conv_name: null,
    conv_created_by: 'u1',
    conv_created_at: '2026-12-01T10:00:00Z',
    conv_updated_at: '2026-12-15T10:00:00Z',
    last_message: { id: 'm1', content: 'Hallo!', message_type: 'text', sender_id: 'u2', sender_name: 'Mira Berg', created_at: '2026-12-15T10:00:00Z' },
    participants: [
      { id: 'u1', display_name: 'Jyn Berg', avatar_url: null, role: 'member', joined_at: '2026-12-01T10:00:00Z' },
      { id: 'u2', display_name: 'Mira Berg', avatar_url: 'https://x/mira.png', role: 'member', joined_at: '2026-12-01T10:00:00Z' },
    ],
    ...overrides,
  };
}

/** Zeile aus `messages`. */
export function messageRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'm1',
    conversation_id: 'c1',
    sender_id: 'u2',
    content: 'Hallo!',
    message_type: 'text',
    media_url: null,
    metadata: {},
    deletion_state: 'active',
    created_at: '2026-12-15T10:00:00Z',
    ...overrides,
  };
}
