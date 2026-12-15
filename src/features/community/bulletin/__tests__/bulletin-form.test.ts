import { contentCounter, parseContent } from '../bulletin-form';

describe('parseContent', () => {
  it('schneidet Leerraum ab und nimmt den Text an', () => {
    expect(parseContent('  Hallo Welt \n')).toEqual({ ok: true, content: 'Hallo Welt' });
  });

  it('lehnt leeren oder nur aus Leerraum bestehenden Text ab', () => {
    expect(parseContent('')).toEqual({ ok: false, error: 'empty' });
    expect(parseContent('  \n ')).toEqual({ ok: false, error: 'empty' });
  });

  it('erlaubt genau 500 Zeichen und lehnt 501 ab', () => {
    expect(parseContent('a'.repeat(500)).ok).toBe(true);
    expect(parseContent('a'.repeat(501))).toEqual({ ok: false, error: 'tooLong' });
  });

  it('zählt Emojis als ein Zeichen', () => {
    expect(parseContent('🏔'.repeat(500)).ok).toBe(true);
  });
});

describe('contentCounter', () => {
  it('meldet die Stufen ok, warn (ab 450) und over (über 500)', () => {
    expect(contentCounter('a'.repeat(449))).toEqual({ used: 449, max: 500, level: 'ok' });
    expect(contentCounter('a'.repeat(450)).level).toBe('warn');
    expect(contentCounter('a'.repeat(500)).level).toBe('warn');
    expect(contentCounter('a'.repeat(501)).level).toBe('over');
  });
});
