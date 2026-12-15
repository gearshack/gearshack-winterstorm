import { BULLETIN_LIMITS, characterCount } from './bulletin';

export type ContentError = 'empty' | 'tooLong';

export type ParsedContent = { ok: true; content: string } | { ok: false; error: ContentError };

/** Prüft den Text eines Beitrags oder einer Antwort: nicht leer, höchstens 500 Zeichen. */
export function parseContent(value: string): ParsedContent {
  const content = value.trim();
  if (content === '') return { ok: false, error: 'empty' };
  if (characterCount(content) > BULLETIN_LIMITS.maxLength) return { ok: false, error: 'tooLong' };
  return { ok: true, content };
}

export interface ContentCounter {
  used: number;
  max: number;
  /** `warn` ab 450 Zeichen, `over` über dem Limit. */
  level: 'ok' | 'warn' | 'over';
}

/** Zeichenzähler für das Eingabefeld. */
export function contentCounter(value: string): ContentCounter {
  const used = characterCount(value);
  const max = BULLETIN_LIMITS.maxLength;
  return { used, max, level: used > max ? 'over' : used >= BULLETIN_LIMITS.warnAt ? 'warn' : 'ok' };
}
