import type { WordGate } from '../types';
import type { Book, Word } from './books';
import { spellMatchesItem } from './speech';

export type Mode = 'zh' | 'en' | 'spell';

export const MODE_LABEL: Record<Mode, string> = {
  zh: '看词选义',
  en: '看义选词',
  spell: '拼写',
};

export function wordKey(word: Word): string {
  return `${word.bookId}:${word.id}`;
}

export function isMastered(gate?: WordGate): boolean {
  return !!gate?.meaningOk && !!gate?.spellOk;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pickRound(
  words: Word[],
  states: Record<string, WordGate>,
  size: number,
  mode: Mode,
  reviewOnly: boolean,
): Word[] {
  const ranked = words.filter((word) => {
    const gate = states[wordKey(word)];
    if (reviewOnly) return (gate?.misses || 0) > 0 && !isMastered(gate);
    return true;
  });
  const score = (word: Word) => {
    const gate = states[wordKey(word)];
    if (isMastered(gate)) return 5;
    const misses = gate?.misses || 0;
    const gateOk = mode === 'spell' ? gate?.spellOk : gate?.meaningOk;
    return (misses > 0 ? 0 : 2) + (gateOk ? 1 : 0);
  };
  const buckets = new Map<number, Word[]>();
  for (const word of ranked) {
    const key = score(word);
    buckets.set(key, [...(buckets.get(key) || []), word]);
  }
  const ordered = [...buckets.keys()]
    .sort((a, b) => a - b)
    .flatMap((key) => shuffle(buckets.get(key) || []));
  return ordered.slice(0, Math.max(1, size));
}

export function nextGate(prev: WordGate | undefined, mode: Mode, correct: boolean): WordGate {
  const gate: WordGate = {
    meaningOk: !!prev?.meaningOk,
    spellOk: !!prev?.spellOk,
    misses: prev?.misses || 0,
  };
  if (correct) {
    if (mode === 'spell') gate.spellOk = true;
    else gate.meaningOk = true;
    return gate;
  }
  gate.misses += 1;
  if (mode === 'spell') gate.spellOk = false;
  else gate.meaningOk = false;
  return gate;
}

export function meaningChoices(word: Word, pool: Word[]): string[] {
  const others = shuffle(pool.filter((item) => item.id !== word.id && item.zh !== word.zh))
    .slice(0, 3)
    .map((item) => item.zh);
  return shuffle([word.zh, ...others]);
}

export function wordChoices(word: Word, pool: Word[]): Word[] {
  const others = shuffle(pool.filter((item) => item.id !== word.id && item.word !== word.word)).slice(0, 3);
  return shuffle([word, ...others]);
}

export function spellingOk(input: string, word: Word): boolean {
  return spellMatchesItem(input, word);
}

export function parseWordList(text: string): { word: string; zh: string; ipa?: string }[] {
  const rows: { word: string; zh: string; ipa?: string }[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (/^(word|单词|english)\b/i.test(line)) continue;
    const cols = splitLine(line);
    if (cols.length < 2) continue;
    const word = cols[0].replace(/^["']|["']$/g, '').trim();
    const zh = cols[1].replace(/^["']|["']$/g, '').trim();
    const ipa = cols[2]?.trim();
    if (!word || !zh) continue;
    rows.push({ word, zh, ipa: ipa || undefined });
  }
  return rows;
}

function splitLine(line: string): string[] {
  if (line.includes('\t')) return line.split('\t').map((part) => part.trim());
  if (line.includes('|')) return line.split('|').map((part) => part.trim());
  if (line.includes(',')) return line.split(',').map((part) => part.trim().replace(/^"|"$/g, ''));
  const dashed = line.split(/\s+[-—]\s+/);
  if (dashed.length >= 2) return dashed.map((part) => part.trim());
  return line.split(/\s{2,}/).map((part) => part.trim());
}

export function wordsMentioned(texts: string[], books: Book[]): Word[] {
  const hits: Word[] = [];
  const seen = new Set<string>();
  for (const book of books) {
    for (const word of book.words) {
      const token = word.word
        .replace(/\([^)]*\)/g, ' ')
        .replace(/[.?!,]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (token.replace(/\s/g, '').length < 3) continue;
      const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
      const re = new RegExp(`(^|[^A-Za-z])${escaped}([^A-Za-z]|$)`, 'i');
      if (!texts.some((text) => re.test(text))) continue;
      const key = wordKey(word);
      if (seen.has(key)) continue;
      seen.add(key);
      hits.push(word);
    }
  }
  return hits;
}
