import { UNIT_META as g3meta, VOCAB as g3 } from '../../../grade3-weekend-vocab/src/data/vocab';
import { UNIT_META as g7meta, VOCAB as g7 } from '../../../src/data/vocab';
import type { CustomBook } from '../types';

export interface Word {
  id: string;
  bookId: string;
  word: string;
  ipa: string;
  pos: string;
  zh: string;
  unit?: number;
  unitTitle?: string;
  speak?: string;
}

export interface Book {
  id: string;
  title: string;
  detail: string;
  words: Word[];
  custom?: boolean;
}

function fromList(
  bookId: string,
  list: { id: string; word: string; ipa: string; pos: string; zh: string; unit: 1 | 2 | 3 | 4; speak?: string }[],
  meta: Record<number, { title: string }>,
): Word[] {
  return list.map((item) => ({
    id: item.id,
    bookId,
    word: item.word,
    ipa: item.ipa,
    pos: item.pos,
    zh: item.zh,
    unit: item.unit,
    unitTitle: meta[item.unit]?.title,
    speak: item.speak,
  }));
}

export function builtinBooks(): Book[] {
  return [
    {
      id: 'g7',
      title: '沪教牛津 2024 七上',
      detail: `U1–U4 · ${g7.length} 词`,
      words: fromList('g7', g7, g7meta),
    },
    {
      id: 'g3',
      title: '广州版三上',
      detail: `U1–U4 · ${g3.length} 词`,
      words: fromList('g3', g3, g3meta),
    },
  ];
}

export function customToBook(book: CustomBook): Book {
  return {
    id: book.id,
    title: book.name,
    detail: `自己导入 · ${book.words.length} 词`,
    custom: true,
    words: book.words.map((word) => ({
      id: word.id,
      bookId: book.id,
      word: word.word,
      ipa: word.ipa || '',
      pos: '',
      zh: word.zh,
      speak: word.speak,
    })),
  };
}

export function allBooks(custom: CustomBook[]): Book[] {
  return [...builtinBooks(), ...custom.map(customToBook)];
}
