import type { Friend, FriendRequest } from '@/features/social/friends';
import type { AppNotification } from '@/features/social/notifications';

export function notification(overrides: Partial<AppNotification> = {}): AppNotification {
  return { id: 'n1', type: 'system', kind: 'system', referenceType: null, referenceId: null, message: 'Welcome to Gearshack', isRead: false, createdAt: new Date(Date.now() - 5 * 60_000).toISOString(), ...overrides };
}

/** Zeile aus `notifications`, wie sie von Supabase kommt. */
export function notificationRow(overrides: Record<string, unknown> = {}) {
  return { id: 'n1', type: 'system', reference_type: null, reference_id: null, message: 'Welcome to Gearshack', is_read: false, created_at: '2026-12-15T10:00:00Z', ...overrides };
}

export function friend(overrides: Partial<Friend> = {}): Friend {
  return { id: 'u2', name: 'Mira Berg', avatar: null, since: '2026-11-01T10:00:00Z', ...overrides };
}

export function friendRequest(overrides: Partial<FriendRequest> = {}): FriendRequest {
  return { id: 'r1', userId: 'u3', name: 'Jonas Fels', avatar: null, message: null, createdAt: new Date(Date.now() - 3_600_000).toISOString(), direction: 'incoming', ...overrides };
}

/** Zeile aus `friend_requests`. */
export function requestRow(overrides: Record<string, unknown> = {}) {
  return { id: 'r1', sender_id: 'u3', recipient_id: 'u1', message: null, status: 'pending', created_at: '2026-12-15T10:00:00Z', expires_at: '2027-01-14T10:00:00Z', ...overrides };
}
