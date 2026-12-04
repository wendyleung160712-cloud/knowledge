import type { DiagState, Edge, NodeResult, PathItem, Question, Report, Status, SubjectPack, Topic } from '../types';
import { gradeQuestion } from './grade';

const DIFF_RANK = { basic: 0, standard: 1, advanced: 2, challenge: 3 };
const TYPE_RANK = { choice: 0, numeric: 1, short: 2, self: 3 };

export interface Graph {
  byId: Map<string, Topic>;
  prereqs: Map<string, Edge[]>;
  dependents: Map<string, string[]>;
  questions: Map<string, Question[]>;
  questionById: Map<string, Question>;
}

export function indexGraph(pack: SubjectPack): Graph {
  const byId = new Map(pack.topics.map((topic) => [topic.id, topic]));
  const prereqs = new Map<string, Edge[]>();
  const dependents = new Map<string, string[]>();
  for (const edge of pack.edges) {
    if (!byId.has(edge.topicId) || !byId.has(edge.prereqId)) continue;
    const list = prereqs.get(edge.topicId) || [];
    list.push(edge);
    prereqs.set(edge.topicId, list);
    const kids = dependents.get(edge.prereqId) || [];
    kids.push(edge.topicId);
    dependents.set(edge.prereqId, kids);
  }
  const questions = new Map<string, Question[]>();
  const questionById = new Map<string, Question>();
  for (const question of pack.questions) {
    const list = questions.get(question.topicId) || [];
    list.push(question);
    questions.set(question.topicId, list);
    questionById.set(question.id, question);
  }
  return { byId, prereqs, dependents, questions, questionById };
}

function blankNode(): NodeResult {
  return { status: 'untested', inferred: false, wrongs: 0, corrects: 0, asked: [] };
}

function walk(start: string, next: (id: string) => string[]): Set<string> {
  const seen = new Set<string>([start]);
  const stack = [start];
  while (stack.length) {
    const cur = stack.pop() as string;
    for (const id of next(cur)) {
      if (!seen.has(id)) {
        seen.add(id);
        stack.push(id);
      }
    }
  }
  return seen;
}

function ancestors(graph: Graph, id: string): Set<string> {
  return walk(id, (cur) => (graph.prereqs.get(cur) || []).map((edge) => edge.prereqId));
}

function descendants(graph: Graph, id: string): Set<string> {
  return walk(id, (cur) => graph.dependents.get(cur) || []);
}

function semRank(sem: string): number {
  if (sem === '上') return 0;
  if (sem === '下') return 1;
  return 2;
}

function byGrade(graph: Graph, a: string, b: string): number {
  const left = graph.byId.get(a);
  const right = graph.byId.get(b);
  if (!left || !right) return a.localeCompare(b);
  if (left.grade !== right.grade) return left.grade - right.grade;
  const sem = semRank(left.sem) - semRank(right.sem);
  if (sem) return sem;
  return left.chapter.localeCompare(right.chapter, 'zh') || left.name.localeCompare(right.name, 'zh');
}

function enqueue(state: DiagState, graph: Graph, ids: string[]) {
  const queued = new Set(state.queue);
  const fresh = ids.filter((id) => {
    const node = state.nodes[id];
    if (!node || queued.has(id)) return false;
    if (node.status === 'weak' || node.status === 'shaky') return false;
    if (node.status === 'mastered') return false;
    return node.status === 'untested';
  });
  fresh.sort((a, b) => byGrade(graph, a, b));
  for (const id of fresh) state.queue.push(id);
}

function markWeak(state: DiagState, graph: Graph, id: string) {
  const node = state.nodes[id];
  if (!node || node.status === 'weak') return;
  node.status = 'weak';
  node.inferred = false;
  const edges = graph.prereqs.get(id) || [];
  const hard = edges.filter((edge) => edge.strength === 'hard').map((edge) => edge.prereqId);
  const soft = edges.filter((edge) => edge.strength === 'soft').map((edge) => edge.prereqId);
  enqueue(state, graph, hard.length ? hard : soft);
}

function inferAncestors(state: DiagState, graph: Graph, id: string) {
  for (const anc of ancestors(graph, id)) {
    if (anc === id) continue;
    const node = state.nodes[anc];
    if (node && node.status === 'untested') {
      node.status = 'mastered';
      node.inferred = true;
    }
  }
}

function pickQuestion(state: DiagState, graph: Graph, topicId: string): Question | null {
  const node = state.nodes[topicId];
  if (!node) return null;
  const used = new Set(node.asked);
  let pool = (graph.questions.get(topicId) || []).filter((question) => !used.has(question.id));
  if (!pool.length) return null;
  if (pool.some((question) => question.type !== 'self')) pool = pool.filter((question) => question.type !== 'self');
  const last = node.asked.length ? graph.questionById.get(node.asked[node.asked.length - 1]) : undefined;
  if (node.wrongs > 0) {
    if (!last) return null;
    pool = pool.filter((question) => DIFF_RANK[question.difficulty] < DIFF_RANK[last.difficulty]);
    if (!pool.length) return null;
    pool.sort((a, b) => DIFF_RANK[a.difficulty] - DIFF_RANK[b.difficulty] || TYPE_RANK[a.type] - TYPE_RANK[b.type]);
    return pool[0];
  }
  const prefer = (question: Question) =>
    question.difficulty === 'standard' ? 0 : question.difficulty === 'basic' ? 1 : question.difficulty === 'advanced' ? 2 : 3;
  pool.sort((a, b) => prefer(a) - prefer(b) || TYPE_RANK[a.type] - TYPE_RANK[b.type]);
  return pool[0];
}

function pull(state: DiagState, graph: Graph) {
  state.currentId = null;
  state.currentQid = null;
  while (state.queue.length && state.askedCount < state.cap) {
    const id = state.queue[0];
    const node = state.nodes[id];
    if (!node || node.status === 'weak' || node.status === 'shaky' || (node.status === 'mastered' && !node.inferred)) {
      state.queue.shift();
      continue;
    }
    const question = pickQuestion(state, graph, id);
    if (!question) {
      if (node.wrongs > 0) markWeak(state, graph, id);
      state.queue.shift();
      continue;
    }
    state.currentId = id;
    state.currentQid = question.id;
    return;
  }
  state.finished = true;
}

export function createDiag(pack: SubjectPack, targetId: string, cap = 16): DiagState {
  const graph = indexGraph(pack);
  if (!graph.byId.has(targetId)) throw new Error('数据集里没有这个知识点');
  const closure = [...ancestors(graph, targetId)];
  const nodes: Record<string, NodeResult> = {};
  for (const id of closure) nodes[id] = blankNode();
  const state: DiagState = {
    subjectId: pack.id,
    targetId,
    cap,
    askedCount: 0,
    queue: [targetId],
    currentId: null,
    currentQid: null,
    nodes,
    closure,
    finished: false,
  };
  pull(state, graph);
  return state;
}

export function submitAnswer(prev: DiagState, graph: Graph, input: string, selfCorrect?: boolean): DiagState {
  const state: DiagState = structuredClone(prev);
  const id = state.currentId;
  const qid = state.currentQid;
  if (!id || !qid) return state;
  const question = graph.questionById.get(qid);
  const node = state.nodes[id];
  if (!question || !node) return state;
  const graded = question.type === 'self' ? (selfCorrect ? 'right' : 'wrong') : gradeQuestion(question, input);
  const correct = graded === 'right';
  node.asked.push(qid);
  state.askedCount += 1;
  if (correct) {
    node.corrects += 1;
    node.status = node.wrongs > 0 ? 'shaky' : 'mastered';
    node.inferred = false;
    inferAncestors(state, graph, id);
    state.queue.shift();
  } else {
    node.wrongs += 1;
    const easier = pickQuestion(state, graph, id);
    if (!(node.wrongs === 1 && easier)) {
      markWeak(state, graph, id);
      state.queue.shift();
    }
  }
  pull(state, graph);
  return state;
}

export function extendDiag(prev: DiagState, graph: Graph, extra = 4): DiagState {
  const state: DiagState = structuredClone(prev);
  state.cap += extra;
  state.finished = false;
  if (!state.queue.length) {
    const weak = state.closure.filter((id) => state.nodes[id]?.status === 'weak');
    const more: string[] = [];
    for (const id of weak) {
      const edges = graph.prereqs.get(id) || [];
      const hard = edges.filter((edge) => edge.strength === 'hard').map((edge) => edge.prereqId);
      const soft = edges.filter((edge) => edge.strength === 'soft').map((edge) => edge.prereqId);
      more.push(...(hard.length ? hard : soft));
    }
    enqueue(state, graph, more);
  }
  pull(state, graph);
  return state;
}

function hasWeakAncestor(graph: Graph, id: string, weak: Set<string>): boolean {
  for (const anc of ancestors(graph, id)) {
    if (anc !== id && weak.has(anc)) return true;
  }
  return false;
}

function sortPath(graph: Graph, ids: string[]): string[] {
  const set = new Set(ids);
  const indeg = new Map<string, number>();
  for (const id of ids) indeg.set(id, 0);
  for (const id of ids) {
    for (const edge of graph.prereqs.get(id) || []) {
      if (set.has(edge.prereqId)) indeg.set(id, (indeg.get(id) || 0) + 1);
    }
  }
  const ready = ids.filter((id) => (indeg.get(id) || 0) === 0);
  const out: string[] = [];
  while (ready.length) {
    ready.sort((a, b) => byGrade(graph, a, b));
    const id = ready.shift() as string;
    out.push(id);
    for (const child of graph.dependents.get(id) || []) {
      if (!set.has(child)) continue;
      indeg.set(child, (indeg.get(child) || 0) - 1);
      if ((indeg.get(child) || 0) === 0) ready.push(child);
    }
  }
  if (out.length < ids.length) {
    const rest = ids.filter((id) => !out.includes(id)).sort((a, b) => byGrade(graph, a, b));
    out.push(...rest);
  }
  return out;
}

function makePlan(path: PathItem[]): { day: number; items: PathItem[] }[] {
  const days = Array.from({ length: 7 }, (_, index) => ({ day: index + 1, items: [] as PathItem[] }));
  if (path.length <= 7) {
    path.forEach((item, index) => days[index].items.push(item));
    return days;
  }
  path.forEach((item, index) => {
    const day = Math.min(6, Math.floor((index * 7) / path.length));
    days[day].items.push(item);
  });
  return days;
}

function toPathItem(topic: Topic, status: Status): PathItem {
  return {
    id: topic.id,
    name: topic.name,
    grade: topic.grade,
    sem: topic.sem,
    chapter: topic.chapter,
    subject: topic.subject,
    status,
    desc: topic.desc,
    mastery: topic.mastery,
  };
}

export function buildReport(state: DiagState, graph: Graph, subjectName: string): Report {
  const counts = { direct: 0, inferred: 0, shaky: 0, weak: 0, untested: 0 };
  for (const id of state.closure) {
    const node = state.nodes[id];
    if (!node || node.status === 'untested') counts.untested += 1;
    else if (node.status === 'weak') counts.weak += 1;
    else if (node.status === 'shaky') counts.shaky += 1;
    else if (node.inferred) counts.inferred += 1;
    else counts.direct += 1;
  }
  const weak = new Set(state.closure.filter((id) => state.nodes[id]?.status === 'weak'));
  const roots = [...weak]
    .filter((id) => !hasWeakAncestor(graph, id, weak))
    .map((id) => {
      const topic = graph.byId.get(id);
      const untestedPrereqs = (graph.prereqs.get(id) || [])
        .map((edge) => edge.prereqId)
        .filter((pid) => state.nodes[pid]?.status === 'untested');
      return {
        id,
        name: topic?.name || id,
        chapter: topic?.chapter || '',
        uncertain: untestedPrereqs.length > 0,
        untestedPrereqs,
      };
    });
  const origins = new Set<string>([
    ...roots.map((root) => root.id),
    ...state.closure.filter((id) => state.nodes[id]?.status === 'shaky'),
  ]);
  const targetAnc = ancestors(graph, state.targetId);
  const between = new Set<string>();
  for (const origin of origins) {
    const down = descendants(graph, origin);
    for (const id of down) {
      if (targetAnc.has(id)) between.add(id);
    }
  }
  const pathIds = [...between].filter((id) => {
    const status = state.nodes[id]?.status;
    return status && status !== 'mastered';
  });
  for (const root of roots) {
    if (!root.uncertain) continue;
    for (const pid of root.untestedPrereqs) {
      if (state.nodes[pid] && state.nodes[pid].status !== 'mastered') pathIds.push(pid);
    }
  }
  const path = sortPath(graph, [...new Set(pathIds)])
    .map((id) => {
      const topic = graph.byId.get(id);
      const node = state.nodes[id];
      if (!topic || !node) return null;
      return toPathItem(topic, node.status);
    })
    .filter((item): item is PathItem => !!item);
  const target = graph.byId.get(state.targetId);
  return {
    id: `${state.targetId}-${state.askedCount}-${Date.now()}`,
    at: Date.now(),
    subjectId: state.subjectId,
    subjectName,
    targetId: state.targetId,
    targetName: target?.name || state.targetId,
    chapter: target?.chapter || '',
    asked: state.askedCount,
    cap: state.cap,
    closureSize: state.closure.length,
    counts,
    roots,
    path,
    plan: makePlan(path),
  };
}

export function currentQuestion(state: DiagState, graph: Graph): Question | null {
  if (!state.currentQid) return null;
  return graph.questionById.get(state.currentQid) || null;
}

export function statusLabel(status: Status): string {
  if (status === 'mastered') return '已掌握';
  if (status === 'shaky') return '不稳';
  if (status === 'weak') return '薄弱';
  return '未测';
}
