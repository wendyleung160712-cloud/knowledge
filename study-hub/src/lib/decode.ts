import type { Catalog, Difficulty, Edge, QType, Question, SubjectPack, Topic } from '../types';

const DIFF: Record<string, Difficulty> = {
  b: 'basic',
  s: 'standard',
  a: 'advanced',
  c: 'challenge',
};
const QTYPES: Record<string, QType> = {
  C: 'choice',
  N: 'numeric',
  S: 'short',
  F: 'self',
};

type TopicRow = [string, string, number, string, string, string, string, string, string?];
type EdgeRow = [string, string, string];
type Place = [number, number, string, string];
type QuestionRow = [
  string,
  string,
  string,
  string,
  string,
  string,
  string,
  [string, string][] | null,
  string[] | null,
  string,
];

export interface TopicsDoc {
  id: string;
  name: string;
  hujiao?: string;
  topics: TopicRow[];
  borrowed?: TopicRow[];
  edges: EdgeRow[];
  edition?: Record<string, Place>;
}

function topicFromRow(row: TopicRow, fallbackSubject: string, borrowed: boolean, edition: Record<string, Place>): Topic {
  const place = edition[row[0]];
  return {
    id: row[0],
    name: row[1],
    grade: row[2],
    sem: row[3],
    chapter: row[4],
    domain: row[5],
    desc: row[6],
    mastery: row[7],
    subject: row[8] || fallbackSubject,
    borrowed,
    hujiao: place
      ? { grade: place[0], term: place[1], unit: place[2] || '', chapter: place[3] || '' }
      : undefined,
  };
}

export function decodeTopics(doc: TopicsDoc): Omit<SubjectPack, 'questions'> {
  const edition = doc.edition || {};
  const topics = [
    ...doc.topics.map((row) => topicFromRow(row, doc.id, false, edition)),
    ...(doc.borrowed || []).map((row) => topicFromRow(row, doc.id, true, edition)),
  ];
  const edges: Edge[] = doc.edges.map((row) => ({
    topicId: row[0],
    prereqId: row[1],
    strength: row[2] === 's' ? 'soft' : 'hard',
  }));
  return { id: doc.id, name: doc.name, hujiao: doc.hujiao === 'draft', topics, edges };
}

export function decodeQuestions(doc: { questions: QuestionRow[] }): Question[] {
  return doc.questions.map((row) => ({
    id: row[0],
    topicId: row[1],
    difficulty: DIFF[row[2]] || 'standard',
    type: QTYPES[row[3]] || 'short',
    prompt: row[4],
    answer: row[5],
    explanation: row[6] || '',
    choices: row[7]?.map(([key, text]) => ({ key, text })),
    accept: row[8] || undefined,
    unordered: (row[9] || '').includes('u'),
    percent: (row[9] || '').includes('p'),
  }));
}

export function joinPack(topicsDoc: TopicsDoc, questionsDoc: { questions: QuestionRow[] }): SubjectPack {
  return { ...decodeTopics(topicsDoc), questions: decodeQuestions(questionsDoc) };
}

export type { Catalog };
