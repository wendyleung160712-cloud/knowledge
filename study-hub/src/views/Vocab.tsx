import { useMemo, useState } from 'react';
import { TopBar } from '../components';
import type { Book, Word } from '../lib/books';
import { speakItem } from '../lib/speech';
import { MODE_LABEL, isMastered, meaningChoices, parseWordList, spellingOk, wordChoices, wordKey, type Mode } from '../lib/vocab';
import type { WordGate } from '../types';

export function VocabHome({
  books,
  states,
  focus,
  onStart,
  onSaveBook,
  onDeleteBook,
  onBack,
}: {
  books: Book[];
  states: Record<string, WordGate>;
  focus: Word[];
  onStart: (book: Book, mode: Mode, size: number, reviewOnly: boolean, only?: Word[]) => void;
  onSaveBook: (name: string, text: string) => string;
  onDeleteBook: (id: string) => void;
  onBack: () => void;
}) {
  const [bookId, setBookId] = useState(books[0]?.id || 'g7');
  const [mode, setMode] = useState<Mode>('zh');
  const [size, setSize] = useState(10);
  const [importText, setImportText] = useState('');
  const [importName, setImportName] = useState('我的词表');
  const [message, setMessage] = useState('');
  const book = books.find((item) => item.id === bookId) || books[0];
  const stats = useMemo(() => {
    if (!book) return { mastered: 0, missed: 0 };
    let mastered = 0;
    let missed = 0;
    for (const word of book.words) {
      const gate = states[wordKey(word)];
      if (isMastered(gate)) mastered += 1;
      else if ((gate?.misses || 0) > 0) missed += 1;
    }
    return { mastered, missed };
  }, [book, states]);

  if (!book) return null;

  return (
    <div>
      <TopBar title="背单词闯关" kicker="课本词表优先" onBack={onBack} />
      <p className="text-stone-600">意思和拼写都答对，这个词才算掌握。读音用设备自己的英文语音，不使用别人的角色或配音。</p>
      {focus.length ? (
        <button
          type="button"
          className="mt-4 min-h-14 w-full rounded-3xl bg-amber-100 p-4 text-left font-bold text-amber-950 ring-1 ring-amber-300"
          onClick={() => onStart(book, 'zh', Math.min(15, focus.length), false, focus)}
        >
          这次英语诊断里，出现了词表中的 {focus.length} 个词。用这些词闯关。
        </button>
      ) : null}
      <div className="mt-4 grid gap-2">
        {books.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setBookId(item.id)}
            className={`min-h-16 rounded-3xl px-4 py-3 text-left ${item.id === book.id ? 'bg-teal-800 text-white' : 'bg-white ring-1 ring-stone-200'}`}
          >
            <span className="block text-lg font-extrabold">{item.title}</span>
            <span className={`text-sm ${item.id === book.id ? 'text-teal-100' : 'text-stone-500'}`}>{item.detail}</span>
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-stone-600">
        这本已掌握 {stats.mastered}/{book.words.length}，还有 {stats.missed} 个错过、还没掌握。
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {(Object.keys(MODE_LABEL) as Mode[]).map((item) => (
          <button key={item} type="button" onClick={() => setMode(item)} className={`min-h-12 rounded-full px-4 font-bold ${mode === item ? 'bg-stone-900 text-white' : 'bg-white ring-1 ring-stone-200'}`}>
            {MODE_LABEL[item]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        {[5, 10, 15].map((n) => (
          <button key={n} type="button" onClick={() => setSize(n)} className={`min-h-12 rounded-full px-4 font-bold ${size === n ? 'bg-teal-800 text-white' : 'bg-white ring-1 ring-stone-200'}`}>
            {n} 词
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <button type="button" className="min-h-14 rounded-2xl bg-teal-800 font-extrabold text-white" onClick={() => onStart(book, mode, size, false)}>
          开始这一轮
        </button>
        <button type="button" className="min-h-14 rounded-2xl bg-white font-extrabold ring-1 ring-stone-200" onClick={() => onStart(book, mode, size, true)}>
          只复习错过的
        </button>
      </div>

      <section className="mt-6 rounded-3xl bg-white p-4 ring-1 ring-stone-200">
        <h2 className="text-lg font-extrabold">导入词表</h2>
        <p className="mt-1 text-sm leading-6 text-stone-600">每行「单词,中文」，也可以用制表符或竖线。第三列可以写音标。不会上传。</p>
        <input className="mt-3 min-h-12 w-full rounded-2xl bg-stone-50 px-3 ring-1 ring-stone-200" value={importName} onChange={(event) => setImportName(event.target.value)} aria-label="词表名称" />
        <textarea className="mt-2 min-h-28 w-full rounded-2xl bg-stone-50 p-3 ring-1 ring-stone-200" value={importText} onChange={(event) => setImportText(event.target.value)} placeholder={'hello,你好\nworld,世界'} />
        <label className="mt-2 flex min-h-12 cursor-pointer items-center justify-center rounded-2xl bg-teal-50 px-4 font-bold text-teal-900">
          选择 CSV 或 TXT 文件
          <input
            className="sr-only"
            type="file"
            accept=".csv,.txt,text/plain"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              setImportText(await file.text());
              setMessage(`已读入「${file.name}」，点保存词表后才会留下。`);
              if (!importName || importName === '我的词表') setImportName(file.name.replace(/\.(csv|txt)$/i, ''));
            }}
          />
        </label>
        <button
          type="button"
          className="mt-3 min-h-12 rounded-2xl bg-stone-900 px-4 font-bold text-white"
          onClick={() => {
            const note = onSaveBook(importName, importText);
            setMessage(note);
            if (note.startsWith('已保存')) setImportText('');
          }}
        >
          保存词表
        </button>
        {message ? <p className="mt-2 text-sm">{message}</p> : null}
        {books.filter((item) => item.custom).map((item) => (
          <button key={item.id} type="button" className="mt-2 block font-bold text-rose-700" onClick={() => onDeleteBook(item.id)}>
            删除「{item.title}」
          </button>
        ))}
      </section>
    </div>
  );
}

export interface RoundStep {
  word: Word;
  correct: boolean;
}

export function BattleView({
  title,
  words,
  pool,
  mode,
  onStep,
  onDone,
  onBack,
}: {
  title: string;
  words: Word[];
  pool: Word[];
  mode: Mode;
  onStep: (word: Word, correct: boolean) => void;
  onDone: (steps: RoundStep[]) => void;
  onBack: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [marks, setMarks] = useState<Array<'ok' | 'miss' | 'todo'>>(words.map(() => 'todo'));
  const [steps, setSteps] = useState<RoundStep[]>([]);
  const [input, setInput] = useState('');
  const [showIpa, setShowIpa] = useState(false);
  const [feedback, setFeedback] = useState<{ correct: boolean } | null>(null);
  const word = words[index];
  const choices = useMemo(() => (word && mode === 'zh' ? meaningChoices(word, pool) : []), [word, mode, pool]);
  const wordOptions = useMemo(() => (word && mode === 'en' ? wordChoices(word, pool) : []), [word, mode, pool]);

  if (!word) return null;

  function finish(correct: boolean) {
    const nextMarks = marks.slice();
    nextMarks[index] = correct ? 'ok' : 'miss';
    const nextSteps = [...steps, { word, correct }];
    setMarks(nextMarks);
    setSteps(nextSteps);
    setFeedback({ correct });
    onStep(word, correct);
  }

  function next() {
    setFeedback(null);
    setInput('');
    setShowIpa(false);
    if (index + 1 >= words.length) onDone(steps);
    else setIndex(index + 1);
  }

  const correctCount = marks.filter((mark) => mark === 'ok').length;

  return (
    <div>
      <TopBar title={title} kicker={`${MODE_LABEL[mode]} · ${index + 1}/${words.length}`} onBack={onBack} />
      <Trail marks={marks} />
      <p className="text-sm text-stone-500">答对，小书包往前走一格。答错，这一格留下，单词回到复习。</p>
      <div className="mt-4 rounded-3xl bg-white p-5 ring-1 ring-stone-200">
        {mode === 'zh' ? (
          <>
            <p className="text-4xl font-extrabold tracking-wide" lang="en">{word.word}</p>
            <p className="mt-1 text-lg font-semibold text-indigo-700">{word.ipa || ''}</p>
          </>
        ) : (
          <p className="text-3xl font-extrabold">{word.zh}</p>
        )}
        {word.pos ? <p className="mt-1 text-sm font-bold text-stone-500">{word.pos}</p> : null}
        <button type="button" className="mt-3 min-h-12 rounded-2xl bg-indigo-50 px-4 font-extrabold text-indigo-900" onClick={() => speakItem(word)}>
          听读音
        </button>
        {mode === 'spell' ? (
          <button type="button" className="ml-2 min-h-12 rounded-2xl px-4 font-bold text-stone-600" onClick={() => setShowIpa((value) => !value)}>
            {showIpa ? '隐藏音标' : '看音标'}
          </button>
        ) : null}
        {mode === 'spell' && showIpa ? <p className="mt-2 text-lg font-semibold text-indigo-700">{word.ipa}</p> : null}
      </div>

      {feedback ? (
        <div className={`mt-4 rounded-3xl p-4 ${feedback.correct ? 'bg-emerald-50' : 'bg-rose-50'}`}>
          <p className="text-xl font-extrabold">{feedback.correct ? '对了' : '先记住这个'}</p>
          {!feedback.correct ? (
            <p className="mt-2 text-lg">
              <span lang="en" className="font-extrabold">{word.word}</span>
              {word.ipa ? <span className="ml-2 text-indigo-700">{word.ipa}</span> : null}
              <span className="mt-1 block">{word.zh}</span>
            </p>
          ) : null}
          <p className="mt-2 text-sm text-stone-600">掌握需要意思和拼写都对过。这一轮对了 {correctCount} 个。</p>
          {index + 1 < words.length ? (
            <button type="button" className="mt-3 min-h-14 w-full rounded-2xl bg-stone-900 font-extrabold text-white" onClick={next}>
              下一词
            </button>
          ) : (
            <button type="button" className="mt-3 min-h-14 w-full rounded-2xl bg-teal-800 font-extrabold text-white" onClick={() => onDone(steps)}>
              看这一轮小结
            </button>
          )}
        </div>
      ) : mode === 'spell' ? (
        <form
          className="mt-4 grid gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!input.trim()) return;
            finish(spellingOk(input, word));
          }}
        >
          <input className="min-h-14 rounded-2xl bg-white px-4 text-lg ring-1 ring-stone-200" value={input} onChange={(event) => setInput(event.target.value)} placeholder="拼写这个词" autoCapitalize="off" autoCorrect="off" lang="en" />
          <button type="submit" className="min-h-14 rounded-2xl bg-teal-800 font-extrabold text-white">提交拼写</button>
        </form>
      ) : mode === 'zh' ? (
        <div className="mt-4 grid gap-2">
          {choices.map((zh) => (
            <button key={zh} type="button" className="min-h-14 rounded-2xl bg-white px-4 text-left text-lg font-semibold ring-1 ring-stone-200" onClick={() => finish(zh === word.zh)}>
              {zh}
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-4 grid gap-2">
          {wordOptions.map((option) => (
            <button key={option.id} type="button" className="min-h-14 rounded-2xl bg-white px-4 text-left text-lg font-semibold ring-1 ring-stone-200" lang="en" onClick={() => finish(option.id === word.id)}>
              {option.word}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Trail({ marks }: { marks: Array<'ok' | 'miss' | 'todo'> }) {
  const current = Math.max(0, marks.findIndex((mark) => mark === 'todo'));
  return (
    <div className="flex gap-2 overflow-x-auto py-2">
      {marks.map((mark, index) => (
        <div key={index} className="relative flex h-12 w-12 shrink-0 items-center justify-center">
          {index === current ? (
            <svg className="absolute -top-1" width="26" height="18" viewBox="0 0 26 18" aria-hidden>
              <rect x="4" y="6" width="16" height="10" rx="2" fill="#0f766e" />
              <path d="M9 6 V4 a4 4 0 0 1 8 0 V6" fill="none" stroke="#0f766e" strokeWidth="2" />
            </svg>
          ) : null}
          <span className={`mt-3 h-4 w-8 rounded-full ${mark === 'ok' ? 'bg-teal-700' : mark === 'miss' ? 'bg-rose-400' : 'bg-stone-300'}`} />
        </div>
      ))}
    </div>
  );
}

export function RecapView({
  steps,
  onReview,
  onBack,
}: {
  steps: RoundStep[];
  onReview: () => void;
  onBack: () => void;
}) {
  const missed = steps.filter((step) => !step.correct);
  const right = steps.length - missed.length;
  return (
    <div>
      <TopBar title="这一轮走完了" onBack={onBack} />
      <p className="text-2xl font-extrabold">答对 {right} / {steps.length}</p>
      <p className="mt-1 text-stone-600">错过的词还留在复习里。意思和拼写都对过，才会从「未掌握」里拿掉。</p>
      <ul className="mt-4 space-y-2">
        {steps.map((step, index) => (
          <li key={`${step.word.id}-${index}`} className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-stone-200">
            <span className={`font-extrabold ${step.correct ? 'text-emerald-700' : 'text-rose-700'}`}>{step.correct ? '对' : '错'}</span>
            <div>
              <p className="font-bold" lang="en">{step.word.word} <span className="text-indigo-700">{step.word.ipa}</span></p>
              <p className="text-sm text-stone-600">{step.word.zh}</p>
            </div>
            <button type="button" className="ml-auto min-h-12 rounded-xl bg-indigo-50 px-3 font-bold text-indigo-900" onClick={() => speakItem(step.word)}>听</button>
          </li>
        ))}
      </ul>
      {missed.length ? (
        <button type="button" className="mt-4 min-h-14 w-full rounded-2xl bg-teal-800 font-extrabold text-white" onClick={onReview}>
          把这 {missed.length} 个错过的再走一遍
        </button>
      ) : (
        <p className="mt-4 font-bold text-emerald-800">这一轮都对了。</p>
      )}
    </div>
  );
}

export function importNote(name: string, text: string): { note: string; words: { word: string; zh: string; ipa?: string }[] } {
  const words = parseWordList(text);
  if (!words.length) return { note: '没有读到「单词,中文」这样的行。', words: [] };
  return { note: `已保存「${name || '我的词表'}」，${words.length} 个词。`, words };
}
