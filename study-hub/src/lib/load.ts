import { joinPack, type TopicsDoc } from './decode';
import type { Catalog, SubjectPack } from '../types';

const cache = new Map<string, Promise<SubjectPack>>();

function base(): string {
  return import.meta.env.BASE_URL;
}

export async function loadCatalog(): Promise<Catalog> {
  const res = await fetch(`${base()}data/index.json`);
  if (!res.ok) throw new Error('学科目录没有加载出来');
  return res.json() as Promise<Catalog>;
}

export function loadSubject(id: string): Promise<SubjectPack> {
  const hit = cache.get(id);
  if (hit) return hit;
  const pending = Promise.all([
    fetch(`${base()}data/${id}.topics.json`).then((res) => {
      if (!res.ok) throw new Error('知识点没有加载出来');
      return res.json() as Promise<TopicsDoc>;
    }),
    fetch(`${base()}data/${id}.questions.json`).then((res) => {
      if (!res.ok) throw new Error('题目没有加载出来');
      return res.json() as Promise<{ questions: Parameters<typeof joinPack>[1]['questions'] }>;
    }),
  ]).then(([topics, questions]) => joinPack(topics, questions));
  cache.set(id, pending);
  pending.catch(() => cache.delete(id));
  return pending;
}
