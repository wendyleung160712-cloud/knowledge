import { useEffect, useMemo, useState } from 'react';
import { allBooks, type Book, type Word } from './lib/books';
import { buildReport, createDiag, extendDiag, indexGraph, submitAnswer, type Graph } from './lib/diagnose';
import { loadCatalog, loadSubject } from './lib/load';
import { initSpeechVoices } from './lib/speech';
import { activeChild, addWrong, childReports, childVocab, childWrongs, loadStore, patchWord, rememberReport, saveStore } from './lib/storage';
import { isMastered, nextGate, pickRound, wordKey, wordsMentioned, type Mode } from './lib/vocab';
import type { Catalog, DiagState, Question, Report, Store, SubjectPack } from './types';
import { HomeView } from './views/Home';
import { PickView } from './views/Pick';
import { PlanView } from './views/Plan';
import { QuizView } from './views/Quiz';
import { ReportView } from './views/Report';
import { BattleView, RecapView, VocabHome, importNote, type RoundStep } from './views/Vocab';
import { WrongsView } from './views/Wrongs';

type View = 'home' | 'pick' | 'quiz' | 'report' | 'plan' | 'vocab' | 'battle' | 'recap' | 'wrongs';

interface BattleState {
  title: string;
  words: Word[];
  pool: Word[];
  mode: Mode;
  book: Book;
}

export default function App() {
  const [store, setStore] = useState<Store>(() => loadStore());
  const [view, setView] = useState<View>('home');
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [subjectId, setSubjectId] = useState('math');
  const [pack, setPack] = useState<SubjectPack | null>(null);
  const [graph, setGraph] = useState<Graph | null>(null);
  const [diag, setDiag] = useState<DiagState | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [focus, setFocus] = useState<Word[]>([]);
  const [battle, setBattle] = useState<BattleState | null>(null);
  const [recap, setRecap] = useState<RoundStep[]>([]);

  useEffect(() => {
    saveStore(store);
  }, [store]);

  useEffect(() => {
    initSpeechVoices();
    loadCatalog().then(setCatalog).catch(() => setError('学科目录没有加载出来'));
  }, []);

  useEffect(() => {
    if (view !== 'pick') return;
    let cancel = false;
    setLoading(true);
    setError('');
    loadSubject(subjectId)
      .then((next) => {
        if (cancel) return;
        setPack(next);
        setGraph(indexGraph(next));
        setLoading(false);
      })
      .catch(() => {
        if (cancel) return;
        setError('这一科的数据没有加载出来。可以换一科，或刷新再试。');
        setLoading(false);
      });
    return () => {
      cancel = true;
    };
  }, [view, subjectId]);

  const books = useMemo(() => allBooks(store.customBooks), [store.customBooks]);
  const vocabState = childVocab(store);

  function openReport(state: DiagState, source: SubjectPack, g: Graph) {
    const next = buildReport(state, g, source.name);
    setReport(next);
    setStore((prev) => rememberReport(prev, next));
    setView('report');
  }

  function startTopic(topicId: string) {
    if (!pack || !graph) return;
    try {
      const next = createDiag(pack, topicId, 16);
      setDiag(next);
      setView('quiz');
    } catch (err) {
      setError(err instanceof Error ? err.message : '这个知识点开不了诊断');
    }
  }

  function commitQuiz(question: Question, yours: string, correct: boolean) {
    if (!diag || !graph || !pack) return;
    if (!correct) {
      const topic = graph.byId.get(question.topicId);
      setStore((prev) =>
        addWrong(prev, {
          id: `${question.id}-${Date.now()}`,
          at: Date.now(),
          kind: 'quiz',
          subjectId: pack.id,
          topicId: question.topicId,
          topicName: topic?.name,
          prompt: question.prompt,
          yours,
          correct: question.answer,
          explanation: question.explanation,
        }),
      );
    }
    const next = submitAnswer(diag, graph, yours, question.type === 'self' ? correct : undefined);
    setDiag(next);
  }

  function launchBattle(book: Book, mode: Mode, size: number, reviewOnly: boolean, only?: Word[]) {
    const pool = only && only.length ? only : book.words;
    const words = pickRound(pool, vocabState, Math.min(size, pool.length), mode, reviewOnly && !only);
    if (!words.length) {
      setError(reviewOnly ? '这本里还没有错过、又没掌握的词。' : '这本词表是空的。');
      return;
    }
    setError('');
    setBattle({ title: book.title, words, pool: book.words, mode, book });
    setView('battle');
  }

  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 pb-10 pt-4 safe-pb">
      {view === 'home' ? (
        <HomeView
          store={store}
          setStore={setStore}
          catalog={catalog}
          onDiagnose={() => setView('pick')}
          onVocab={() => setView('vocab')}
          onWrongs={() => setView('wrongs')}
          onReport={() => {
            const latest = childReports(store)[0];
            if (latest) {
              setReport(latest);
              setView('report');
            }
          }}
        />
      ) : null}

      {view === 'pick' ? (
        <PickView
          catalog={catalog}
          subjectId={subjectId}
          pack={pack && pack.id === subjectId ? pack : null}
          loading={loading}
          error={error}
          onSubject={(id) => {
            setSubjectId(id);
            setPack(null);
          }}
          onStart={(topic) => startTopic(topic.id)}
          onBack={() => setView('home')}
        />
      ) : null}

      {view === 'quiz' && diag && graph ? (
        <QuizView
          graph={graph}
          diag={diag}
          onBack={() => setView('pick')}
          onAnswer={commitQuiz}
          onStop={() => pack && openReport(diag, pack, graph)}
        />
      ) : null}

      {view === 'report' && report ? (
        <ReportView
          report={report}
          catalog={catalog}
          onBack={() => setView('home')}
          onMore={
            diag && graph && pack && diag.targetId === report.targetId
              ? () => {
                  const next = extendDiag(diag, graph, 4);
                  setDiag(next);
                  if (next.currentQid) setView('quiz');
                  else openReport(next, pack, graph);
                }
              : undefined
          }
          onPlan={() => setView('plan')}
          onVocab={(topicIds) => {
            const texts = (pack?.topics || [])
              .filter((topic) => topicIds.includes(topic.id) || topic.id === report.targetId)
              .flatMap((topic) => [topic.name, topic.desc]);
            setFocus(wordsMentioned(texts, books.filter((book) => book.id === 'g7' || book.id === 'g3')));
            setView('vocab');
          }}
          onWrongs={() => setView('wrongs')}
        />
      ) : null}

      {view === 'plan' && report ? <PlanView report={report} onBack={() => setView('report')} /> : null}

      {view === 'vocab' ? (
        <div>
          {error ? <p className="mb-3 rounded-2xl bg-amber-50 p-3 font-semibold text-amber-900">{error}</p> : null}
          <VocabHome
            books={books}
            states={vocabState}
            focus={focus}
            onBack={() => setView('home')}
            onStart={launchBattle}
            onDeleteBook={(id) => setStore({ ...store, customBooks: store.customBooks.filter((book) => book.id !== id) })}
            onSaveBook={(name, text) => {
              const parsed = importNote(name, text);
              if (!parsed.words.length) return parsed.note;
              const id = `custom-${Date.now().toString(36)}`;
              setStore({
                ...store,
                customBooks: [
                  ...store.customBooks,
                  {
                    id,
                    name: name.trim() || '我的词表',
                    words: parsed.words.map((word, index) => ({
                      id: `w${index}`,
                      word: word.word,
                      zh: word.zh,
                      ipa: word.ipa,
                    })),
                  },
                ],
              });
              return parsed.note;
            }}
          />
        </div>
      ) : null}

      {view === 'battle' && battle ? (
        <BattleView
          title={battle.title}
          words={battle.words}
          pool={battle.pool}
          mode={battle.mode}
          onBack={() => setView('vocab')}
          onStep={(word, correct) => {
            const key = wordKey(word);
            setStore((prev) => {
              const gate = nextGate(childVocab(prev)[key], battle.mode, correct);
              let next = patchWord(prev, key, gate);
              if (!correct) {
                next = addWrong(next, {
                  id: `${key}-${Date.now()}`,
                  at: Date.now(),
                  kind: 'vocab',
                  prompt: battle.mode === 'zh' ? word.word : word.zh,
                  yours: '没答对',
                  correct: battle.mode === 'spell' || battle.mode === 'en' ? word.word : word.zh,
                  wordKey: key,
                });
              }
              return next;
            });
          }}
          onDone={(steps) => {
            setRecap(steps);
            setView('recap');
          }}
        />
      ) : null}

      {view === 'recap' ? (
        <RecapView
          steps={recap}
          onBack={() => setView('vocab')}
          onReview={() => {
            if (!battle) return;
            const missed = recap.filter((step) => !step.correct).map((step) => step.word);
            const unique = [...new Map(missed.map((word) => [wordKey(word), word])).values()];
            if (!unique.length) return;
            setBattle({ ...battle, words: unique });
            setView('battle');
          }}
        />
      ) : null}

      {view === 'wrongs' ? (
        <WrongsView
          items={childWrongs(store)}
          onBack={() => setView('home')}
          onVocab={() => {
            const missed = books
              .flatMap((book) => book.words)
              .filter((word) => {
                const gate = vocabState[wordKey(word)];
                return (gate?.misses || 0) > 0 && !isMastered(gate);
              });
            setFocus(missed);
            setView('vocab');
          }}
        />
      ) : null}

      <p className="sr-only">{activeChild(store).name}</p>
    </main>
  );
}
