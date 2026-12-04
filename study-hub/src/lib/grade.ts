import type { Question } from '../types';

export type Grade = 'right' | 'wrong' | 'self';

function toHalf(s: string): string {
  return s
    .replace(/[！-～]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/\u3000/g, ' ');
}

interface Rat {
  n: number;
  d: number;
}

function parseRat(raw: string): Rat | null {
  let s = toHalf(raw).trim().replace(/\s+/g, '');
  if (!s) return null;
  let sign = 1;
  if (s.startsWith('+')) s = s.slice(1);
  if (s.startsWith('-')) {
    sign = -1;
    s = s.slice(1);
  }
  const frac = s.match(/^(\d+)\/(\d+)$/);
  if (frac) {
    const d = Number(frac[2]);
    if (!d) return null;
    return { n: sign * Number(frac[1]), d };
  }
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const [whole, fracPart = ''] = s.split('.');
  const d = 10 ** fracPart.length;
  const n = Number(whole) * d + (fracPart ? Number(fracPart) : 0);
  return { n: sign * n, d: d || 1 };
}

function sameRat(a: Rat, b: Rat): boolean {
  return a.n * b.d === b.n * a.d;
}

function splitPieces(raw: string): string[] {
  return toHalf(raw)
    .split(/[,，、;；]/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function compareNumeric(input: string, answer: string, unordered: boolean): boolean {
  const got = splitPieces(input).map(parseRat);
  const exp = splitPieces(answer).map(parseRat);
  if (got.some((x) => !x) || exp.some((x) => !x)) return false;
  const a = got as Rat[];
  const b = exp as Rat[];
  if (a.length !== b.length || !a.length) return false;
  if (!unordered) return a.every((item, i) => sameRat(item, b[i]));
  const used = new Set<number>();
  return a.every((item) => {
    const idx = b.findIndex((other, i) => !used.has(i) && sameRat(item, other));
    if (idx < 0) return false;
    used.add(idx);
    return true;
  });
}

function normText(raw: string): string {
  return toHalf(raw)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/');
}

function percentMatch(input: string, answer: string): boolean {
  const body = toHalf(input).trim().replace(/\s+/g, '').replace(/%$/, '');
  const got = parseRat(body);
  const exp = parseRat(answer);
  if (!got || !exp) return false;
  return sameRat(got, exp);
}

export function gradeQuestion(q: Question, input: string): Grade {
  if (q.type === 'self') return 'self';
  const text = input.trim();
  if (!text) return 'wrong';
  if (q.type === 'choice') {
    const letter = toHalf(text).trim().toUpperCase();
    if (letter === q.answer.trim().toUpperCase()) return 'right';
    const choice = q.choices?.find((item) => item.key.toUpperCase() === q.answer.trim().toUpperCase());
    if (choice && normText(text) === normText(choice.text)) return 'right';
    return 'wrong';
  }
  if (q.type === 'numeric') {
    if (q.percent) return percentMatch(text, q.answer) ? 'right' : 'wrong';
    if (compareNumeric(text, q.answer, !!q.unordered)) return 'right';
    return 'wrong';
  }
  const accepted = [q.answer, ...(q.accept || [])];
  return accepted.some((item) => normText(item) === normText(text)) ? 'right' : 'wrong';
}

export function formatAnswer(q: Question): string {
  if (q.type === 'choice') {
    const choice = q.choices?.find((item) => item.key.toUpperCase() === q.answer.trim().toUpperCase());
    return choice ? `${q.answer}. ${choice.text}` : q.answer;
  }
  return q.answer;
}

export function difficultyLabel(d: Question['difficulty']): string {
  if (d === 'basic') return '基础';
  if (d === 'standard') return '常规';
  if (d === 'advanced') return '提高';
  return '挑战';
}
