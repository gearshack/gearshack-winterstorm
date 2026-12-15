import type { Loadout, LoadoutItem } from '@/features/loadouts/loadout';
import type { VipLoadoutDetail, VipProfile } from '@/features/vip/queries';
import type { Vip, VipLoadoutSummary } from '@/features/vip/vip';

export function vip(overrides: Partial<Vip> = {}): Vip {
  return {
    id: 'v1',
    name: 'Devin (Backcountry Exposure)',
    slug: 'devin-backcountry-exposure',
    bio: 'Gear reviews and tips for backpacking.',
    avatar: null,
    socialLinks: [
      { key: 'website', url: 'https://backcountryexposure.com' },
      { key: 'youtube', url: 'https://www.youtube.com/@BackcountryExposure' },
    ],
    status: 'curated',
    featured: true,
    claimedByUserId: null,
    videos: [],
    followerCount: 3,
    ...overrides,
  };
}

export function vipProfile(overrides: Partial<VipProfile> = {}): VipProfile {
  return { ...vip(), isFollowing: false, ...overrides };
}

/** Zeile aus `vip_accounts` samt Follower-Zähler, wie sie von Supabase kommt. */
export function vipRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'v1',
    name: 'Devin (Backcountry Exposure)',
    slug: 'devin-backcountry-exposure',
    bio: ' Gear reviews and tips for backpacking. ',
    avatar_url: 'https://yt3.googleusercontent.com/avatar=s160',
    social_links: { twitter: '', website: 'https://backcountryexposure.com', youtube: 'https://www.youtube.com/@BackcountryExposure', instagram: '' },
    status: 'curated',
    is_featured: true,
    claimed_by_user_id: null,
    featured_video_urls: [],
    follower_count: [{ count: 3 }],
    ...overrides,
  };
}

export function vipLoadoutSummary(overrides: Partial<VipLoadoutSummary> = {}): VipLoadoutSummary {
  return { id: 'l1', name: 'PCT 2026 base kit', description: 'Lightweight desert setup', activityTypes: ['hiking'], seasons: ['summer'], sourceUrl: null, updatedAt: '2026-12-01T10:00:00Z', ...overrides };
}

export function vipLoadoutRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'l1',
    name: 'PCT 2026 base kit',
    description: 'Lightweight desert setup',
    activity_types: ['hiking'],
    seasons: ['summer'],
    source_attribution: { type: 'youtube', url: 'https://www.youtube.com/watch?v=abcdefghijk', checkedAt: '2026-12-01' },
    created_at: '2026-11-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
    ...overrides,
  };
}

export function referenceItem(overrides: Partial<LoadoutItem> = {}): LoadoutItem {
  return {
    id: 'i1',
    loadoutId: 'l1',
    gearItemId: null,
    kind: 'reference',
    quantity: 1,
    isWorn: false,
    isConsumable: false,
    isLuxury: false,
    sortOrder: 0,
    reference: { name: 'Zpacks Duplex', brand: 'Zpacks', weightGrams: 539, category: null, imageUrl: null, notes: null, productTypeId: null },
    ...overrides,
  };
}

export function vipLoadout(overrides: Partial<Loadout> = {}): Loadout {
  return {
    id: 'l1',
    name: 'PCT 2026 base kit',
    description: 'Lightweight desert setup',
    tripDate: null,
    activityTypes: ['hiking'],
    seasons: ['summer'],
    heroImageCfId: null,
    isVip: true,
    createdAt: '2026-11-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    items: [referenceItem()],
    ...overrides,
  };
}

export function vipLoadoutDetail(overrides: Partial<VipLoadoutDetail> = {}): VipLoadoutDetail {
  return { loadout: vipLoadout(), sourceUrl: 'https://www.youtube.com/watch?v=abcdefghijk', ...overrides };
}
