import type { Topic } from '../types';

export function chapterGroup(chapter: string): string {
  return chapter.replace(/\s+\d+(?:\.\d+)*$/, '').trim() || chapter || '未分章';
}

export function bookKey(topic: Pick<Topic, 'grade' | 'sem'>): string {
  return `${topic.grade}|${topic.sem}`;
}

export function semRank(sem: string): number {
  if (sem === '上') return 0;
  if (sem === '下') return 1;
  return 2;
}

export function bookLabel(topics: Topic[]): string {
  if (!topics.length) return '未分册';
  const grade = topics[0].grade;
  const sem = topics[0].sem;
  if (grade >= 1 && grade <= 9) {
    const names = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
    const semText = sem === '上' ? '上册' : sem === '下' ? '下册' : sem === '全' ? '全一册' : sem;
    return `${names[grade - 1]}年级${semText}`;
  }
  const heads = topics.map((topic) => (topic.chapter || '').split(/\s+/)[0] || '').filter(Boolean);
  if (heads.length && heads.every((head) => head === heads[0]) && !heads[0].endsWith('第')) return heads[0];
  return `册次 ${grade}（${sem || '未标上下'}）`;
}

export function hujiaoLabel(topic: Topic): string {
  if (!topic.hujiao) return '';
  return [topic.hujiao.unit, topic.hujiao.chapter].filter(Boolean).join(' ');
}
