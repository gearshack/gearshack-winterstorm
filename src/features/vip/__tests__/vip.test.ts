import { vipLoadoutRow, vipRow } from '@/test/vip-fixtures';

import { isValidSlug, mapSocialLinks, mapVideos, mapVipLoadoutRows, mapVipRows, safeWebUrl, sanitizeSearch, sourceUrlOf, youtubeId } from '../vip';

describe('safeWebUrl', () => {
  it('lässt http- und https-Adressen durch', () => {
    expect(safeWebUrl('https://example.com/a?b=1')).toBe('https://example.com/a?b=1');
    expect(safeWebUrl('  http://example.com ')).toBe('http://example.com');
  });

  it('weist andere Schemata, Leeres und Nicht-Text ab', () => {
    for (const bad of ['javascript:alert(1)', 'file:///etc/passwd', 'mailto:a@b.de', 'ftp://x.de', '//example.com', 'example.com', '', '   ', 'https://', 'https://a b.de', null, undefined, 42, {}]) {
      expect(safeWebUrl(bad)).toBeNull();
    }
  });
});

describe('youtubeId', () => {
  it.each([
    ['https://www.youtube.com/watch?v=abcdefghijk', 'abcdefghijk'],
    ['https://www.youtube.com/watch?list=x&v=abcdefghijk&t=3', 'abcdefghijk'],
    ['https://youtu.be/abcdefghijk', 'abcdefghijk'],
    ['https://www.youtube.com/embed/abcdefghijk', 'abcdefghijk'],
    ['https://www.youtube.com/shorts/abc_efg-ijk', 'abc_efg-ijk'],
  ])('erkennt %s', (url, id) => expect(youtubeId(url)).toBe(id));

  it('liefert null für andere Seiten und zu kurze Kennungen', () => {
    expect(youtubeId('https://vimeo.com/123456789')).toBeNull();
    expect(youtubeId('https://www.youtube.com/watch?v=kurz')).toBeNull();
    expect(youtubeId('https://www.youtube.com/@Kanal')).toBeNull();
  });
});

describe('mapVideos', () => {
  it('baut Karten mit Vorschaubild und Abspieladresse, ohne Doppelte und Ungültige', () => {
    const videos = mapVideos(['https://youtu.be/abcdefghijk', 'https://www.youtube.com/watch?v=abcdefghijk', 'javascript:alert(1)', 'https://vimeo.com/1', 42, 'https://youtu.be/ZYXWVUTSRQP']);
    expect(videos).toEqual([
      { url: 'https://youtu.be/abcdefghijk', id: 'abcdefghijk', thumbnail: 'https://img.youtube.com/vi/abcdefghijk/mqdefault.jpg', watchUrl: 'https://www.youtube.com/watch?v=abcdefghijk' },
      { url: 'https://youtu.be/ZYXWVUTSRQP', id: 'ZYXWVUTSRQP', thumbnail: 'https://img.youtube.com/vi/ZYXWVUTSRQP/mqdefault.jpg', watchUrl: 'https://www.youtube.com/watch?v=ZYXWVUTSRQP' },
    ]);
  });

  it('begrenzt die Zahl und verträgt Nicht-Listen', () => {
    const many = Array.from({ length: 10 }, (_, i) => `https://youtu.be/abcdefghi${String(i).padStart(2, '0')}`);
    expect(mapVideos(many)).toHaveLength(6);
    expect(mapVideos(many, 2)).toHaveLength(2);
    expect(mapVideos(null)).toEqual([]);
    expect(mapVideos('x')).toEqual([]);
  });
});

describe('mapSocialLinks', () => {
  it('nimmt nur gültige Adressen in fester Reihenfolge', () => {
    expect(mapSocialLinks({ twitter: 'https://x.com/a', website: 'https://a.de', youtube: '', instagram: 'javascript:1', other: 'https://b.de' })).toEqual([
      { key: 'website', url: 'https://a.de' },
      { key: 'twitter', url: 'https://x.com/a' },
    ]);
  });

  it('verträgt ungültige Eingaben', () => {
    expect(mapSocialLinks(null)).toEqual([]);
    expect(mapSocialLinks([])).toEqual([]);
    expect(mapSocialLinks('x')).toEqual([]);
  });
});

describe('mapVipRows', () => {
  it('wandelt eine Zeile um, mit gekürztem Text, Follower-Zähler und Auftritten', () => {
    const [vip] = mapVipRows([vipRow({ featured_video_urls: ['https://youtu.be/abcdefghijk'] })]);
    expect(vip).toMatchObject({ id: 'v1', slug: 'devin-backcountry-exposure', bio: 'Gear reviews and tips for backpacking.', avatar: 'https://yt3.googleusercontent.com/avatar=s160', status: 'curated', featured: true, claimedByUserId: null, followerCount: 3 });
    expect(vip.socialLinks.map((link) => link.key)).toEqual(['website', 'youtube']);
    expect(vip.videos).toHaveLength(1);
  });

  it('versteht bestätigte Profile und fehlende Angaben', () => {
    const [vip] = mapVipRows([vipRow({ status: 'claimed', claimed_by_user_id: 'u9', bio: null, avatar_url: '', follower_count: [], is_featured: null })]);
    expect(vip).toMatchObject({ status: 'claimed', claimedByUserId: 'u9', bio: '', avatar: null, followerCount: 0, featured: false });
  });

  it('behandelt unbekannte Status als kuratiert und verträgt einen kaputten Zähler', () => {
    const [vip] = mapVipRows([vipRow({ status: 'seltsam', follower_count: 'x' })]);
    expect(vip.status).toBe('curated');
    expect(vip.followerCount).toBe(0);
  });

  it('lässt unlesbare Zeilen weg', () => {
    expect(mapVipRows([vipRow({ id: 'a' }), { id: 'b' }, null, vipRow({ id: 'c' })]).map((row) => row.id)).toEqual(['a', 'c']);
    expect(mapVipRows(undefined)).toEqual([]);
  });
});

describe('VIP-Packlisten', () => {
  it('liest Zeilen mit gültiger Quelladresse', () => {
    const [loadout] = mapVipLoadoutRows([vipLoadoutRow()]);
    expect(loadout).toEqual({ id: 'l1', name: 'PCT 2026 base kit', description: 'Lightweight desert setup', activityTypes: ['hiking'], seasons: ['summer'], sourceUrl: 'https://www.youtube.com/watch?v=abcdefghijk', updatedAt: '2026-12-01T10:00:00Z' });
  });

  it('verträgt fehlende Angaben und ungültige Quellen', () => {
    const rows = mapVipLoadoutRows([vipLoadoutRow({ description: '  ', activity_types: null, seasons: 'x', source_attribution: { url: 'javascript:1' }, updated_at: null }), { name: 'ohne Kennung' }]);
    expect(rows).toEqual([{ id: 'l1', name: 'PCT 2026 base kit', description: null, activityTypes: [], seasons: [], sourceUrl: null, updatedAt: '' }]);
  });

  it('liest die Quelle aus beliebiger Zuordnung', () => {
    expect(sourceUrlOf({ type: 'web', url: 'https://example.com' })).toBe('https://example.com');
    expect(sourceUrlOf(null)).toBeNull();
    expect(sourceUrlOf('x')).toBeNull();
    expect(sourceUrlOf({ type: 'web' })).toBeNull();
  });
});

describe('sanitizeSearch', () => {
  it('entschärft Muster- und Filterzeichen', () => {
    expect(sanitizeSearch('50%_off')).toBe('50\\%\\_off');
    expect(sanitizeSearch('a,b(c)d')).toBe('abcd');
    expect(sanitizeSearch('name.eq.x')).toBe('name eq x');
    expect(sanitizeSearch('a\\b')).toBe('a\\\\b');
  });

  it('kürzt auf 100 Zeichen und schneidet Ränder ab', () => {
    expect(sanitizeSearch(`  ${'x'.repeat(150)}  `).length).toBeLessThanOrEqual(100);
    expect(sanitizeSearch('   ')).toBe('');
  });
});

describe('isValidSlug', () => {
  it('lässt nur Kleinbuchstaben, Ziffern und Bindestriche zu', () => {
    expect(isValidSlug('devin-backcountry-exposure')).toBe(true);
    expect(isValidSlug('a')).toBe(false);
    expect(isValidSlug('../x')).toBe(false);
    expect(isValidSlug('Groß')).toBe(false);
    expect(isValidSlug(undefined)).toBe(false);
    expect(isValidSlug('a'.repeat(101))).toBe(false);
  });
});
