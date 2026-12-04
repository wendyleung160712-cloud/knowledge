export type Difficulty = 'basic' | 'standard' | 'advanced' | 'challenge';
export type QType = 'choice' | 'numeric' | 'short' | 'self';
export type Strength = 'hard' | 'soft';
export type Status = 'mastered' | 'shaky' | 'weak' | 'untested';

export interface Choice {
  key: string;
  text: string;
}

export interface Question {
  id: string;
  topicId: string;
  difficulty: Difficulty;
  type: QType;
  prompt: string;
  answer: string;
  explanation: string;
  choices?: Choice[];
  accept?: string[];
  unordered?: boolean;
  percent?: boolean;
}

export interface HujiaoPlace {
  grade: number;
  term: number;
  unit: string;
  chapter: string;
}

export interface Topic {
  id: string;
  name: string;
  grade: number;
  sem: string;
  chapter: string;
  domain: string;
  desc: string;
  mastery: string;
  subject: string;
  borrowed: boolean;
  hujiao?: HujiaoPlace;
}

export interface Edge {
  topicId: string;
  prereqId: string;
  strength: Strength;
}

export interface SubjectPack {
  id: string;
  name: string;
  hujiao: boolean;
  topics: Topic[];
  edges: Edge[];
  questions: Question[];
}

export interface CatalogSubject {
  id: string;
  name: string;
  topics: number;
  edges: number;
  questions: number;
  borrowedTopics: number;
  hujiao: boolean;
}

export interface Catalog {
  source: string;
  license: string;
  commit: string;
  retrieved: string;
  note: string;
  counts: { topics: number; edges: number; questions: number };
  subjects: CatalogSubject[];
}

export interface NodeResult {
  status: Status;
  inferred: boolean;
  wrongs: number;
  corrects: number;
  asked: string[];
}

export interface DiagState {
  subjectId: string;
  targetId: string;
  cap: number;
  askedCount: number;
  queue: string[];
  currentId: string | null;
  currentQid: string | null;
  nodes: Record<string, NodeResult>;
  closure: string[];
  finished: boolean;
}

export interface PathItem {
  id: string;
  name: string;
  grade: number;
  sem: string;
  chapter: string;
  subject: string;
  status: Status;
  desc: string;
  mastery: string;
}

export interface Report {
  id: string;
  at: number;
  subjectId: string;
  subjectName: string;
  targetId: string;
  targetName: string;
  chapter: string;
  asked: number;
  cap: number;
  closureSize: number;
  counts: {
    direct: number;
    inferred: number;
    shaky: number;
    weak: number;
    untested: number;
  };
  roots: {
    id: string;
    name: string;
    chapter: string;
    uncertain: boolean;
    untestedPrereqs: string[];
  }[];
  path: PathItem[];
  plan: { day: number; items: PathItem[] }[];
}

export interface Child {
  id: string;
  name: string;
  note: string;
}

export interface WrongItem {
  id: string;
  at: number;
  kind: 'quiz' | 'vocab';
  subjectId?: string;
  topicId?: string;
  topicName?: string;
  prompt: string;
  yours: string;
  correct: string;
  explanation?: string;
  wordKey?: string;
}

export interface WordGate {
  meaningOk: boolean;
  spellOk: boolean;
  misses: number;
}

export interface Store {
  version: 1;
  children: Child[];
  activeChildId: string;
  diagnoses: Record<string, Report[]>;
  wrongs: Record<string, WrongItem[]>;
  vocab: Record<string, Record<string, WordGate>>;
  customBooks: CustomBook[];
}

export interface CustomBook {
  id: string;
  name: string;
  words: CustomWord[];
}

export interface CustomWord {
  id: string;
  word: string;
  zh: string;
  ipa?: string;
  speak?: string;
}
