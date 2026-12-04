import { TopBar } from '../components';
import type { WrongItem } from '../types';

export function WrongsView({ items, onBack, onVocab }: { items: WrongItem[]; onBack: () => void; onVocab: () => void }) {
  return (
    <div>
      <TopBar title="错题本" kicker="诊断和单词闯关记在一起" onBack={onBack} />
      {!items.length ? <p>还没有错过的题。去诊断或闯关之后，错的会留在这里。</p> : null}
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.id} className="rounded-3xl bg-white p-4 ring-1 ring-stone-200">
            <p className="text-sm font-bold text-stone-500">{item.kind === 'vocab' ? '单词' : item.topicName || '诊断'}</p>
            <p className="mt-1 leading-7">{item.prompt}</p>
            <p className="mt-2 text-sm">你的答案：{item.yours}</p>
            <p className="text-sm">正确答案：{item.correct}</p>
            {item.explanation ? <p className="mt-1 text-sm leading-6 text-stone-600">{item.explanation}</p> : null}
          </li>
        ))}
      </ul>
      {items.some((item) => item.kind === 'vocab') ? (
        <button type="button" className="mt-4 min-h-12 rounded-2xl bg-teal-800 px-5 font-extrabold text-white" onClick={onVocab}>
          把错过的单词再走一遍
        </button>
      ) : null}
    </div>
  );
}
