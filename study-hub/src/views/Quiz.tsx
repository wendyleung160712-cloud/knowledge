import { useState } from 'react';
import { RichText, TopBar } from '../components';
import { currentQuestion } from '../lib/diagnose';
import { difficultyLabel, formatAnswer, gradeQuestion } from '../lib/grade';
import type { Graph } from '../lib/diagnose';
import type { DiagState, Question, Topic } from '../types';

export function QuizView({
  graph,
  diag,
  onAnswer,
  onStop,
  onBack,
}: {
  graph: Graph;
  diag: DiagState;
  onAnswer: (question: Question, yours: string, correct: boolean) => void;
  onStop: () => void;
  onBack: () => void;
}) {
  const question = currentQuestion(diag, graph);
  const topic = question ? graph.byId.get(question.topicId) : undefined;
  const [input, setInput] = useState('');
  const [feedback, setFeedback] = useState<{ question: Question; yours: string; correct: boolean } | null>(null);

  if (!question || !topic) {
    return (
      <div>
        <TopBar title="这一轮先停在这里" onBack={onBack} />
        <p className="text-lg leading-7">题量到了，或者这条先修上已经没有要问的题。</p>
        <button type="button" className="mt-4 min-h-12 rounded-2xl bg-amber-800 px-5 font-extrabold text-white" onClick={onStop}>
          看诊断结果
        </button>
      </div>
    );
  }

  function settle(q: Question, yours: string, correct: boolean) {
    setFeedback({ question: q, yours, correct });
  }

  return (
    <div>
      <TopBar title={topic.name} kicker={`第 ${diag.askedCount + 1} 题 · 上限 ${diag.cap}`} onBack={onBack} />
      <p className="text-sm text-stone-500">{topic.chapter}</p>
      {topic.borrowed ? <p className="mt-1 text-sm font-semibold text-amber-800">这是先修学科里的知识点，诊断顺着先修走过来的。</p> : null}
      <p className="mt-3 text-lg leading-8">
        <RichText text={feedback ? feedback.question.prompt : question.prompt} />
      </p>
      <p className="mt-1 text-sm font-semibold text-stone-500">{difficultyLabel((feedback || { question }).question.difficulty)} · 答案以数据集为准</p>
      {diag.askedCount > 0 && !feedback ? (
        <button type="button" className="mt-2 min-h-12 font-bold text-amber-900 underline" onClick={onStop}>
          先看目前的结果
        </button>
      ) : null}

      {feedback ? (
        <Feedback feedback={feedback} onNext={() => {
          onAnswer(feedback.question, feedback.yours, feedback.correct);
          setFeedback(null);
          setInput('');
        }} />
      ) : question.type === 'choice' && question.choices?.length ? (
        <div className="mt-4 grid gap-2">
          {question.choices.map((choice) => (
            <button
              key={choice.key}
              type="button"
              className="min-h-14 rounded-2xl bg-white px-4 py-3 text-left text-lg font-semibold ring-1 ring-stone-200"
              onClick={() => settle(question, choice.key, gradeQuestion(question, choice.key) === 'right')}
            >
              <span className="mr-2 font-extrabold">{choice.key}</span>
              <RichText text={choice.text} />
            </button>
          ))}
        </div>
      ) : question.type === 'self' ? (
        <div className="mt-4 grid gap-2">
          <p className="rounded-2xl bg-white p-4 leading-7 ring-1 ring-stone-200">参考答案：{question.answer}</p>
          <button type="button" className="min-h-14 rounded-2xl bg-emerald-700 font-extrabold text-white" onClick={() => settle(question, '我写对了', true)}>
            我写对了
          </button>
          <button type="button" className="min-h-14 rounded-2xl bg-rose-700 font-extrabold text-white" onClick={() => settle(question, '还不会', false)}>
            还不会
          </button>
        </div>
      ) : (
        <form
          className="mt-4 grid gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!input.trim()) return;
            settle(question, input.trim(), gradeQuestion(question, input) === 'right');
          }}
        >
          <input
            className="min-h-14 rounded-2xl bg-white px-4 text-lg ring-1 ring-stone-200"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={question.type === 'numeric' ? '填数字或分数' : '写下答案'}
            inputMode={question.type === 'numeric' ? 'text' : 'text'}
            autoCapitalize="off"
            autoCorrect="off"
          />
          <button type="submit" className="min-h-14 rounded-2xl bg-amber-800 font-extrabold text-white">
            提交
          </button>
        </form>
      )}
    </div>
  );
}

function Feedback({
  feedback,
  onNext,
}: {
  feedback: { question: Question; yours: string; correct: boolean };
  onNext: () => void;
}) {
  return (
    <div className={`mt-4 rounded-3xl p-4 ${feedback.correct ? 'bg-emerald-50 ring-1 ring-emerald-200' : 'bg-rose-50 ring-1 ring-rose-200'}`}>
      <p className="text-xl font-extrabold">{feedback.correct ? '这题对了' : '这题还不对'}</p>
      <p className="mt-2">你的答案：{feedback.yours || '（空）'}</p>
      <p className="mt-1">
        数据集答案：<RichText text={formatAnswer(feedback.question)} />
      </p>
      {feedback.question.explanation ? (
        <p className="mt-2 leading-7">
          <RichText text={feedback.question.explanation} />
        </p>
      ) : null}
      <button type="button" className="mt-4 min-h-14 w-full rounded-2xl bg-stone-900 font-extrabold text-white" onClick={onNext}>
        继续
      </button>
    </div>
  );
}

export type { Topic };
