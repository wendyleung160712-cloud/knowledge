import { useState } from 'react';
import { Attribution } from '../components';
import { activeChild, addChild, childReports, childWrongs, renameChild } from '../lib/storage';
import type { Catalog, Store } from '../types';

export function HomeView({
  store,
  setStore,
  catalog,
  onDiagnose,
  onVocab,
  onWrongs,
  onReport,
}: {
  store: Store;
  setStore: (store: Store) => void;
  catalog: Catalog | null;
  onDiagnose: () => void;
  onVocab: () => void;
  onWrongs: () => void;
  onReport: () => void;
}) {
  const child = activeChild(store);
  const [name, setName] = useState(child.name);
  const [note, setNote] = useState(child.note);
  const latest = childReports(store)[0];
  const wrongs = childWrongs(store).length;
  const counts = catalog?.counts;

  return (
    <div>
      <p className="text-sm font-bold tracking-wide text-amber-800">个人学习 · 不收集账号</p>
      <h1 className="mt-1 text-4xl font-extrabold leading-tight text-stone-900">知识小径</h1>
      <p className="mt-2 text-lg leading-7 text-stone-700">先沿着先修关系找到没学会的那一步，再把课本单词走完。</p>

      <section className="mt-5 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-sm font-bold text-stone-500" htmlFor="child">
            档案
          </label>
          <select
            id="child"
            className="min-h-12 rounded-2xl bg-stone-100 px-3 font-bold"
            value={child.id}
            onChange={(event) => {
              const id = event.target.value;
              const nextChild = store.children.find((item) => item.id === id);
              setStore({ ...store, activeChildId: id });
              if (nextChild) {
                setName(nextChild.name);
                setNote(nextChild.note);
              }
            }}
          >
            {store.children.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
                {item.note ? `（${item.note}）` : ''}
              </option>
            ))}
          </select>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <input
            aria-label="孩子名字"
            className="min-h-12 rounded-2xl bg-stone-50 px-3 ring-1 ring-stone-200"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="名字"
          />
          <input
            aria-label="备注，例如年级"
            className="min-h-12 rounded-2xl bg-stone-50 px-3 ring-1 ring-stone-200"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="备注，例如九年级"
          />
          <button
            type="button"
            className="min-h-12 rounded-2xl bg-stone-900 px-4 font-bold text-white"
            onClick={() => setStore(renameChild(store, child.id, name, note))}
          >
            保存
          </button>
        </div>
        <button
          type="button"
          className="mt-3 min-h-12 font-bold text-amber-900"
          onClick={() => {
            const created = addChild(store, '孩子');
            setStore(created);
            setName('孩子');
            setNote('');
          }}
        >
          再加一个孩子
        </button>
        <p className="mt-1 text-sm text-stone-500">档案只存在这台设备的浏览器里，换设备不会跟着走。</p>
      </section>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <button type="button" onClick={onDiagnose} className="rounded-3xl bg-amber-800 p-5 text-left text-white shadow-sm">
          <p className="text-2xl font-extrabold">知识图谱诊断</p>
          <p className="mt-2 text-base leading-6 text-amber-50">选一个知识点，答错就换更易的题，还错就沿着先修往回找根因。</p>
        </button>
        <button type="button" onClick={onVocab} className="rounded-3xl bg-teal-800 p-5 text-left text-white shadow-sm">
          <p className="text-2xl font-extrabold">背单词闯关</p>
          <p className="mt-2 text-base leading-6 text-teal-50">七上和三上词表。看词选义、看义选词、拼写。答对才算掌握。</p>
        </button>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-white p-3 ring-1 ring-stone-200">
          <p className="text-xl font-extrabold">{counts ? counts.topics.toLocaleString('zh-CN') : '…'}</p>
          <p className="text-sm text-stone-500">知识点</p>
        </div>
        <div className="rounded-2xl bg-white p-3 ring-1 ring-stone-200">
          <p className="text-xl font-extrabold">{counts ? counts.edges.toLocaleString('zh-CN') : '…'}</p>
          <p className="text-sm text-stone-500">先修关系</p>
        </div>
        <div className="rounded-2xl bg-white p-3 ring-1 ring-stone-200">
          <p className="text-xl font-extrabold">{counts ? counts.questions.toLocaleString('zh-CN') : '…'}</p>
          <p className="text-sm text-stone-500">题目</p>
        </div>
      </div>

      {latest ? (
        <button type="button" onClick={onReport} className="mt-4 w-full rounded-3xl bg-white p-4 text-left ring-1 ring-stone-200">
          <p className="text-sm font-bold text-stone-500">最近一次诊断</p>
          <p className="mt-1 text-lg font-extrabold">{latest.subjectName} · {latest.targetName}</p>
          <p className="text-sm text-stone-600">
            薄弱根因 {latest.roots.length} 个 · 建议路径 {latest.path.length} 步
          </p>
        </button>
      ) : null}

      <button type="button" onClick={onWrongs} className="mt-3 min-h-12 w-full rounded-2xl bg-white font-bold text-stone-800 ring-1 ring-stone-200">
        错题本 {wrongs}
      </button>

      <div className="mt-4 flex flex-wrap gap-3 text-sm font-bold">
        <a className="rounded-full bg-white px-4 py-3 text-sky-800 ring-1 ring-sky-200" href="../">
          七上周末刷词
        </a>
        <a className="rounded-full bg-white px-4 py-3 text-emerald-800 ring-1 ring-emerald-200" href="../grade3/">
          三上周末刷词
        </a>
      </div>
      <Attribution catalog={catalog} />
    </div>
  );
}
