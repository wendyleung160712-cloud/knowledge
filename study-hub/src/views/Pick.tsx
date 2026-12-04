import { useMemo, useState } from 'react';
import { TopBar } from '../components';
import { bookKey, bookLabel, chapterGroup, hujiaoLabel, semRank } from '../lib/browse';
import type { Catalog, SubjectPack, Topic } from '../types';

export function PickView({
  catalog,
  subjectId,
  pack,
  loading,
  error,
  onSubject,
  onStart,
  onBack,
}: {
  catalog: Catalog | null;
  subjectId: string;
  pack: SubjectPack | null;
  loading: boolean;
  error: string;
  onSubject: (id: string) => void;
  onStart: (topic: Topic) => void;
  onBack: () => void;
}) {
  const [query, setQuery] = useState('');
  const [edition, setEdition] = useState<'textbook' | 'hujiao'>('textbook');
  const [book, setBook] = useState('');
  const [picked, setPicked] = useState<Topic | null>(null);
  const own = useMemo(() => (pack ? pack.topics.filter((topic) => !topic.borrowed) : []), [pack]);

  const books = useMemo(() => {
    const groups = new Map<string, Topic[]>();
    for (const topic of own) {
      const key = bookKey(topic);
      groups.set(key, [...(groups.get(key) || []), topic]);
    }
    return [...groups.entries()]
      .sort((a, b) => a[1][0].grade - b[1][0].grade || semRank(a[1][0].sem) - semRank(b[1][0].sem))
      .map(([key, topics]) => ({ key, label: bookLabel(topics), topics }));
  }, [own]);

  const hujiaoGroups = useMemo(() => {
    const mapped = own.filter((topic) => topic.hujiao);
    const groups = new Map<string, Topic[]>();
    for (const topic of mapped) {
      const label = topic.hujiao?.unit || hujiaoLabel(topic) || '未写单元';
      groups.set(label, [...(groups.get(label) || []), topic]);
    }
    return [...groups.entries()]
      .sort((a, b) => (a[1][0].hujiao?.grade || 0) - (b[1][0].hujiao?.grade || 0) || (a[1][0].hujiao?.term || 0) - (b[1][0].hujiao?.term || 0) || a[0].localeCompare(b[0], 'zh'))
      .map(([label, topics]) => ({ label, topics }));
  }, [own]);

  const q = query.trim();
  const results = useMemo(() => {
    if (!q) return [];
    return own.filter((topic) => `${topic.name} ${topic.chapter} ${hujiaoLabel(topic)}`.includes(q)).slice(0, 40);
  }, [own, q]);

  const currentBook = books.find((item) => item.key === book) || books[0];
  const chapterBlocks = useMemo(() => {
    if (!currentBook) return [];
    const groups = new Map<string, Topic[]>();
    for (const topic of currentBook.topics) {
      const label = chapterGroup(topic.chapter);
      groups.set(label, [...(groups.get(label) || []), topic]);
    }
    return [...groups.entries()];
  }, [currentBook]);

  return (
    <div className="pb-28">
      <TopBar title="选一个知识点" kicker="知识图谱诊断" onBack={onBack} />
      <div className="flex flex-wrap gap-2">
        {(catalog?.subjects || []).map((subject) => (
          <button
            key={subject.id}
            type="button"
            onClick={() => {
              setPicked(null);
              setBook('');
              setQuery('');
              onSubject(subject.id);
            }}
            className={`min-h-12 shrink-0 rounded-full px-4 font-bold ${subject.id === subjectId ? 'bg-amber-800 text-white' : 'bg-white text-stone-800 ring-1 ring-stone-200'}`}
          >
            {subject.name}
          </button>
        ))}
      </div>
      {error ? <p className="mt-3 rounded-2xl bg-rose-50 p-3 font-semibold text-rose-800">{error}</p> : null}
      {loading || !pack ? <p className="mt-4 text-stone-500">正在加载{catalog?.subjects.find((item) => item.id === subjectId)?.name || ''}…</p> : null}
      {pack ? (
        <>
          <input
            className="mt-3 min-h-12 w-full rounded-2xl bg-white px-4 ring-1 ring-stone-200"
            placeholder="搜索知识点或章节"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {pack.hujiao ? (
            <div className="mt-3 flex gap-2">
              <button type="button" className={`min-h-12 rounded-full px-4 font-bold ${edition === 'textbook' ? 'bg-stone-900 text-white' : 'bg-white ring-1 ring-stone-200'}`} onClick={() => setEdition('textbook')}>
                数据集目录
              </button>
              <button type="button" className={`min-h-12 rounded-full px-4 font-bold ${edition === 'hujiao' ? 'bg-stone-900 text-white' : 'bg-white ring-1 ring-stone-200'}`} onClick={() => setEdition('hujiao')}>
                沪教落点
              </button>
            </div>
          ) : null}
          {edition === 'hujiao' ? (
            <p className="mt-2 text-sm leading-6 text-stone-600">沪教落点来自数据集里的映射文件，状态是 draft，只用来浏览，不当作本站核定的官方目录。</p>
          ) : (
            <p className="mt-2 text-sm text-stone-500">册次和章节用数据集里的原文，本站不改写。</p>
          )}

          {q ? (
            <ul className="mt-3 space-y-2">
              {results.map((topic) => (
                <TopicButton key={topic.id} topic={topic} active={picked?.id === topic.id} onPick={setPicked} />
              ))}
              {!results.length ? <li className="text-stone-500">没有找到。换一个词，或按册翻。</li> : null}
            </ul>
          ) : edition === 'hujiao' ? (
            <div className="mt-3 space-y-4">
              {hujiaoGroups.map((group) => (
                <section key={group.label}>
                  <h2 className="mb-2 font-extrabold">{group.label}</h2>
                  <ul className="space-y-2">
                    {group.topics.map((topic) => (
                      <TopicButton key={topic.id} topic={topic} active={picked?.id === topic.id} onPick={setPicked} hujiao />
                    ))}
                  </ul>
                </section>
              ))}
              <p className="text-sm text-stone-500">另有 {own.filter((topic) => !topic.hujiao).length} 个知识点在数据集里没有沪教落点。</p>
            </div>
          ) : (
            <>
              <div className="mt-3 flex flex-wrap gap-2">
                {books.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setBook(item.key)}
                    className={`min-h-12 shrink-0 rounded-full px-4 font-bold ${(currentBook?.key === item.key) ? 'bg-amber-100 text-amber-950 ring-2 ring-amber-700' : 'bg-white ring-1 ring-stone-200'}`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="mt-2 space-y-4">
                {chapterBlocks.map(([label, topics]) => (
                  <section key={label}>
                    <h2 className="mb-2 text-sm font-bold text-stone-500">{label}</h2>
                    <ul className="space-y-2">
                      {topics.map((topic) => (
                        <TopicButton key={topic.id} topic={topic} active={picked?.id === topic.id} onPick={setPicked} />
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </>
          )}
        </>
      ) : null}

      {picked ? (
        <div className="no-print fixed inset-x-0 bottom-0 z-10 border-t border-stone-200 bg-[#f4efe6]/95 p-4 safe-pb">
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate font-extrabold">{picked.name}</p>
              <p className="truncate text-sm text-stone-600">{edition === 'hujiao' && picked.hujiao ? hujiaoLabel(picked) : picked.chapter}</p>
            </div>
            <button type="button" className="min-h-12 shrink-0 rounded-2xl bg-amber-800 px-5 font-extrabold text-white" onClick={() => onStart(picked)}>
              开始诊断
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function TopicButton({ topic, active, onPick, hujiao = false }: { topic: Topic; active: boolean; onPick: (topic: Topic) => void; hujiao?: boolean }) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onPick(topic)}
        className={`min-h-12 w-full rounded-2xl px-4 py-3 text-left ${active ? 'bg-amber-800 text-white' : 'bg-white ring-1 ring-stone-200'}`}
      >
        <span className="font-bold">{topic.name}</span>
        <span className={`mt-0.5 block text-sm ${active ? 'text-amber-100' : 'text-stone-500'}`}>{hujiao ? hujiaoLabel(topic) : topic.chapter}</span>
      </button>
    </li>
  );
}
