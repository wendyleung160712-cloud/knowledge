import fs from 'node:fs';
import { gradeQuestion } from './grade';
import { joinPack } from './decode';
import { buildReport, createDiag, currentQuestion, extendDiag, indexGraph, submitAnswer } from './diagnose';
import type { Question, SubjectPack } from '../types';

function assert(cond: unknown, message: string) {
  if (!cond) throw new Error(message);
}

function q(partial: Partial<Question> & Pick<Question, 'type' | 'answer'>): Question {
  return {
    id: 'q',
    topicId: 't',
    difficulty: 'basic',
    prompt: 'p',
    explanation: '',
    ...partial,
  };
}

function checkGrade() {
  assert(gradeQuestion(q({ type: 'numeric', answer: '4' }), '4') === 'right', '整数');
  assert(gradeQuestion(q({ type: 'numeric', answer: '1/2' }), '0.5') === 'right', '分数对小数');
  assert(gradeQuestion(q({ type: 'numeric', answer: '-3，-1/2', unordered: true }), '-1/2, -3') === 'right', '无序');
  assert(gradeQuestion(q({ type: 'numeric', answer: '-3，-1/2' }), '-1/2, -3') === 'wrong', '有序不能换');
  assert(gradeQuestion(q({ type: 'numeric', answer: '50', percent: true }), '50%') === 'right', '百分数');
  assert(gradeQuestion(q({ type: 'numeric', answer: '50', percent: true }), '0.5') === 'wrong', '百分数不收小数');
  assert(gradeQuestion(q({ type: 'choice', answer: 'A', choices: [{ key: 'A', text: '4' }, { key: 'B', text: '2' }] }), 'A') === 'right', '选项字母');
  assert(gradeQuestion(q({ type: 'short', answer: 'a+b=b+a', accept: ['b+a=a+b'] }), 'a + b = b + a') === 'right', '短答案空格');
  assert(gradeQuestion(q({ type: 'self', answer: '参考' }), '任意') === 'self', '自评');
}

function tinyPack(): SubjectPack {
  const topic = (id: string, name: string, grade: number) => ({
    id, name, grade, sem: '上', chapter: `${grade} ${name}`, domain: '测试', desc: name, mastery: '', subject: 'math', borrowed: false,
  });
  const edge = (topicId: string, prereqId: string) => ({ topicId, prereqId, strength: 'hard' as const });
  const question = (topicId: string): Question => ({
    id: `${topicId}_q`, topicId, difficulty: 'basic', type: 'numeric', prompt: topicId, answer: '1', explanation: '因为数据集答案是 1。',
  });
  return {
    id: 'math',
    name: '数学',
    hujiao: false,
    topics: [topic('A', '甲', 6), topic('C', '丙', 7), topic('B', '乙', 8), topic('T', '目标', 9)],
    edges: [edge('B', 'A'), edge('T', 'B'), edge('T', 'C')],
    questions: ['A', 'C', 'B', 'T'].map(question),
  };
}

function checkPath() {
  const pack = tinyPack();
  const graph = indexGraph(pack);
  let state = createDiag(pack, 'T', 16);
  assert(currentQuestion(state, graph)?.topicId === 'T', '从目标开始');
  state = submitAnswer(state, graph, '0');
  assert(state.nodes.T.status === 'weak', '没有更易的题，答错就回溯');
  assert(state.queue[0] === 'C', '先问年级更低的直接先修');
  state = submitAnswer(state, graph, '1');
  assert(state.nodes.C.status === 'mastered' && !state.nodes.C.inferred, '丙是直接测对');
  state = submitAnswer(state, graph, '0');
  assert(state.nodes.B.status === 'weak', '乙答错');
  state = submitAnswer(state, graph, '1');
  assert(state.nodes.A.status === 'mastered', '甲测对');
  const report = buildReport(state, graph, '数学');
  assert(report.roots.map((root) => root.id).join() === 'B', '薄弱根因是更早的乙，不是目标本身');
  assert(report.path.map((item) => item.id).join() === 'B,T', '路径从低年级排到目标');
  assert(report.roots[0].uncertain === false, '乙的先修已经测过');

  const passed = submitAnswer(createDiag(pack, 'T', 16), graph, '1');
  const passedReport = buildReport(passed, graph, '数学');
  assert(passedReport.counts.direct === 1, '目标是直接掌握');
  assert(passedReport.counts.inferred === 3, '答对后先修反推为已掌握');
  assert(passedReport.path.length === 0 && passedReport.roots.length === 0, '没有要补的路径');

  let capped = createDiag(pack, 'T', 1);
  capped = submitAnswer(capped, graph, '0');
  assert(capped.finished && capped.askedCount === 1 && !capped.currentQid, '题量到了就停');
  assert(capped.queue.includes('C') && capped.queue.includes('B'), '先修还在队列里');
  const early = buildReport(capped, graph, '数学');
  assert(early.roots[0]?.uncertain === true, '先修还没测，根因不确定');
  assert(early.path.map((item) => item.id).join() === 'C,B,T', '未测先修按年级排进路径');
  assert(early.plan[0].items[0]?.id === 'C' && early.plan[1].items[0]?.id === 'B' && early.plan[2].items[0]?.id === 'T', '短路径从第 1 天排起');
  const more = extendDiag(capped, graph, 4);
  assert(more.currentId === 'C', '加题后继续问先修');
}

function loadMath(): SubjectPack {
  const topics = JSON.parse(fs.readFileSync('public/data/math.topics.json', 'utf8'));
  const questions = JSON.parse(fs.readFileSync('public/data/math.questions.json', 'utf8'));
  return joinPack(topics, questions);
}

function checkReal() {
  const pack = loadMath();
  const graph = indexGraph(pack);
  const target = 'cnm_221';
  assert(graph.byId.get(target)?.name === '配方法', '用数据集里的配方法');
  let state = createDiag(pack, target, 16);
  const first = currentQuestion(state, graph);
  assert(first?.topicId === target && first.difficulty === 'standard' && first.type === 'choice', '先出常规选择题');
  state = submitAnswer(state, graph, first?.answer || '');
  const passed = buildReport(state, graph, '数学');
  assert(passed.counts.direct === 1, '配方法直接掌握');
  assert(passed.counts.inferred === state.closure.length - 1, '其余先修反推掌握');
  assert(passed.counts.weak === 0 && passed.path.length === 0, '答对就不往回走');

  state = createDiag(pack, target, 16);
  state = submitAnswer(state, graph, '不是答案');
  const easier = currentQuestion(state, graph);
  assert(easier?.difficulty === 'basic' && easier.topicId === target, '答错后换更基础的题');
  state = submitAnswer(state, graph, '还是不对');
  assert(state.nodes[target].status === 'weak', '再错就记薄弱');
  const hard = pack.edges.filter((edge) => edge.topicId === target && edge.strength === 'hard').map((edge) => edge.prereqId);
  assert(hard.length >= 1, '配方法在数据里有硬先修');
  for (const id of hard) assert(state.queue.includes(id), `硬先修 ${id} 进入队列`);
  const names = hard.map((id) => graph.byId.get(id)?.name).sort();
  assert(names.includes('完全平方公式') && names.includes('直接开平方法'), '回溯到数据集里的直接先修');
}

checkGrade();
checkPath();
checkReal();
console.log('diagnose tests passed');
