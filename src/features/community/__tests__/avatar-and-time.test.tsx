import { renderHook, screen } from '@testing-library/react-native';

import i18n from '@/i18n';
import { renderScreen } from '@/test/render';

import { Avatar, initialsOf } from '../components/avatar';
import { useRelativeTime } from '../time';

beforeAll(async () => {
  await i18n.changeLanguage('en');
});

describe('initialsOf', () => {
  it('nimmt Vor- und Nachnamen, bei einem Wort die ersten zwei Buchstaben', () => {
    expect(initialsOf('Mira Berg')).toBe('MB');
    expect(initialsOf('mira anna berg')).toBe('MB');
    expect(initialsOf('Mira')).toBe('MI');
    expect(initialsOf('Å')).toBe('Å');
  });

  it('zählt Emojis als ein Zeichen und kommt mit Leerraum und fehlendem Namen zurecht', () => {
    expect(initialsOf('🏔 Berg')).toBe('🏔B');
    expect(initialsOf('   ')).toBe('?');
    expect(initialsOf(null)).toBe('?');
  });
});

describe('Avatar', () => {
  it('zeigt ohne Bild die Anfangsbuchstaben', async () => {
    await renderScreen(<Avatar name="Mira Berg" uri={null} />);
    // Der Avatar ist für VoiceOver verborgen (der Name steht daneben), deshalb auch verborgene Elemente suchen.
    expect(screen.getByText('MB', { includeHiddenElements: true })).toBeTruthy();
  });

  it('zeigt mit Bild keine Buchstaben', async () => {
    await renderScreen(<Avatar name="Mira Berg" uri="https://example.com/a.jpg" />);
    expect(screen.queryByText('MB', { includeHiddenElements: true })).toBeNull();
  });
});

describe('useRelativeTime', () => {
  const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

  it('übersetzt gerade eben, Minuten, Stunden und Tage', async () => {
    const { result } = await renderHook(() => useRelativeTime());
    expect(result.current(ago(5_000))).toBe('just now');
    expect(result.current(ago(5 * 60_000))).toBe('5 min ago');
    expect(result.current(ago(3 * 3_600_000))).toBe('3 h ago');
    expect(result.current(ago(2 * 86_400_000))).toBe('2 d ago');
  });

  it('zeigt ab einer Woche das Datum und bei unlesbarer Zeit nichts', async () => {
    const { result } = await renderHook(() => useRelativeTime());
    expect(result.current('2025-03-04T10:00:00Z')).toBe('Mar 4, 2025');
    expect(result.current('kaputt')).toBe('');
  });
});
