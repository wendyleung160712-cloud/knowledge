import { Fragment, type ReactNode } from 'react';
import type { Catalog, Status } from './types';
import { statusLabel } from './lib/diagnose';

export function TopBar({
  title,
  kicker,
  onBack,
  extra,
}: {
  title: string;
  kicker?: string;
  onBack?: () => void;
  extra?: ReactNode;
}) {
  return (
    <header className="no-print mb-4 flex items-start gap-3">
      {onBack ? (
        <button type="button" onClick={onBack} className="min-h-12 shrink-0 rounded-2xl bg-white px-4 font-bold text-stone-800 shadow-sm">
          返回
        </button>
      ) : null}
      <div className="min-w-0 flex-1">
        {kicker ? <p className="text-sm font-semibold text-amber-800">{kicker}</p> : null}
        <h1 className="text-2xl font-extrabold leading-tight text-stone-900">{title}</h1>
      </div>
      {extra}
    </header>
  );
}

export function StatusPill({ status }: { status: Status }) {
  const cls =
    status === 'mastered'
      ? 'bg-emerald-100 text-emerald-900'
      : status === 'shaky'
        ? 'bg-amber-100 text-amber-950'
        : status === 'weak'
          ? 'bg-rose-100 text-rose-900'
          : 'bg-stone-200 text-stone-700';
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-sm font-bold ${cls}`}>{statusLabel(status)}</span>;
}

export function Attribution({ catalog }: { catalog: Catalog | null }) {
  const commit = catalog?.commit?.slice(0, 7) || '94db63c';
  return (
    <footer className="mt-8 rounded-2xl bg-white/80 p-4 text-sm leading-6 text-stone-600 ring-1 ring-stone-200">
      <p>
        知识点、先修关系和题目来自{' '}
        <a className="inline-flex min-h-11 items-center font-semibold text-stone-800 underline" href="https://github.com/xiaoyang111222/cn-math-taxonomy">
          xiaoyang111222/cn-math-taxonomy
        </a>
        （{commit}，{catalog?.retrieved || '2026-12-04'}）。许可{' '}
        <a className="inline-flex min-h-11 items-center font-semibold text-stone-800 underline" href="https://creativecommons.org/licenses/by-nc/4.0/">
          CC BY-NC 4.0
        </a>
        ：署名，并且只用于非商业学习。本页不代表原作者，题目未经教师审核。
      </p>
      <p className="mt-2">
        <a className="inline-flex min-h-11 items-center font-semibold underline" href={`${import.meta.env.BASE_URL}data/LICENSE`}>
          许可全文
        </a>
      </p>
    </footer>
  );
}

/** Show a^b from the dataset as a superscript. The characters stay the dataset's. */
export function RichText({ text }: { text: string }) {
  const re = /([A-Za-z0-9]+|\([^)]+\))\^(\{[^}]+\}|\d+)/g;
  const nodes: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(re)) {
    const index = match.index ?? 0;
    if (index > last) nodes.push(text.slice(last, index));
    nodes.push(
      <Fragment key={index}>
        {match[1]}
        <sup>{match[2].replace(/[{}]/g, '')}</sup>
      </Fragment>,
    );
    last = index + match[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return <>{nodes}</>;
}

export function Count({ n, label, tone }: { n: number; label: string; tone: string }) {
  return (
    <div className={`rounded-2xl px-3 py-3 text-center ${tone}`}>
      <p className="text-2xl font-extrabold">{n}</p>
      <p className="text-sm font-semibold">{label}</p>
    </div>
  );
}
