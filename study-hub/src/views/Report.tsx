import { Attribution, Count, StatusPill, TopBar } from '../components';
import { statusLabel } from '../lib/diagnose';
import type { Catalog, Report } from '../types';

export function ReportView({
  report,
  catalog,
  onMore,
  onPlan,
  onVocab,
  onWrongs,
  onBack,
}: {
  report: Report;
  catalog: Catalog | null;
  onMore?: () => void;
  onPlan: () => void;
  onVocab: (topicIds: string[]) => void;
  onWrongs: () => void;
  onBack: () => void;
}) {
  const mastered = report.counts.direct + report.counts.inferred;
  const uncertain = report.roots.some((root) => root.uncertain);
  const download = () => {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `诊断-${report.targetName}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const share = async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 1200;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#f4efe6';
    ctx.fillRect(0, 0, 900, 1200);
    ctx.fillStyle = '#1c1917';
    ctx.font = '700 54px sans-serif';
    ctx.fillText('知识小径', 64, 120);
    ctx.font = '600 36px sans-serif';
    wrap(ctx, `${report.subjectName} · ${report.targetName}`, 64, 190, 780, 48);
    ctx.font = '500 30px sans-serif';
    ctx.fillText(`已答 ${report.asked} 题`, 64, 340);
    ctx.fillText(`已掌握 ${mastered}（其中反推 ${report.counts.inferred}）`, 64, 390);
    ctx.fillText(`薄弱 ${report.counts.weak} · 不稳 ${report.counts.shaky} · 未测 ${report.counts.untested}`, 64, 440);
    ctx.fillText(`薄弱根因 ${report.roots.length} 个`, 64, 510);
    report.roots.slice(0, 4).forEach((root, index) => {
      ctx.fillText(`${index + 1}. ${root.name}`, 64, 570 + index * 48);
    });
    ctx.font = '400 24px sans-serif';
    ctx.fillStyle = '#57534e';
    wrap(ctx, '数据：xiaoyang111222/cn-math-taxonomy · CC BY-NC 4.0 · 非商业个人学习', 64, 1080, 780, 36);
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `诊断-${report.targetName}.png`;
    a.click();
  };

  return (
    <div>
      <TopBar title={report.targetName} kicker={`诊断结果 · ${report.subjectName}`} onBack={onBack} />
      <p className="text-sm text-stone-500">{report.chapter}</p>
      <p className="mt-2 text-lg leading-7">
        共 {report.roots.length} 个薄弱根因。建议从年级低的先修补，再回到{report.targetName}。
      </p>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        <Count n={report.asked} label="已答题" tone="bg-sky-100 text-sky-950" />
        <Count n={report.counts.weak} label="薄弱" tone="bg-rose-100 text-rose-950" />
        <Count n={report.counts.shaky} label="不稳" tone="bg-amber-100 text-amber-950" />
        <Count n={mastered} label="已掌握" tone="bg-emerald-100 text-emerald-950" />
        <Count n={report.counts.untested} label="未测" tone="bg-stone-200 text-stone-800" />
      </div>
      <p className="mt-3 text-sm leading-6 text-stone-600">
        已掌握里有 {report.counts.direct} 个是直接答对的，{report.counts.inferred} 个是因为后面的知识点答对、先修被反推的。反推不等于孩子当面做对了。
        {report.asked >= report.cap ? ` 已到这轮题量上限（${report.cap}），没问到的先修仍是未测。` : ''}
        {uncertain ? ' 薄弱根因前面如果还有未测的先修，真正的根因可能更靠前。' : ''}
      </p>

      <section className="mt-5">
        <h2 className="text-xl font-extrabold">薄弱根因</h2>
        {!report.roots.length ? <p className="mt-2 text-stone-600">这次没有找到薄弱点。</p> : null}
        <ul className="mt-2 space-y-2">
          {report.roots.map((root) => (
            <li key={root.id} className="rounded-2xl bg-rose-50 p-4 ring-1 ring-rose-100">
              <p className="font-extrabold">{root.name}</p>
              <p className="text-sm text-stone-600">{root.chapter}</p>
              {root.uncertain ? <p className="mt-1 text-sm font-semibold text-rose-800">它的先修里还有未测的点。</p> : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6">
        <h2 className="text-xl font-extrabold">推荐学习路径</h2>
        <p className="mt-1 text-sm leading-6 text-stone-600">从根因和不稳的点走到目标，只列出还没掌握的知识点，年级从低到高，同一年级里先修在前。</p>
        {!report.path.length ? <p className="mt-2">这条路上没有要补的点。</p> : null}
        <ol className="mt-3 space-y-2">
          {report.path.map((item, index) => (
            <li key={item.id} className="flex gap-3 rounded-2xl bg-white p-4 ring-1 ring-stone-200">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-800 font-extrabold text-white">{index + 1}</span>
              <div>
                <p className="font-extrabold">
                  {item.name} <StatusPill status={item.status} />
                </p>
                <p className="text-sm text-stone-500">{item.chapter}</p>
                {item.desc ? <p className="mt-1 text-sm leading-6 text-stone-700">{item.desc}</p> : null}
                {item.mastery ? <p className="mt-1 text-sm text-stone-600">数据集里的掌握标准：{item.mastery}</p> : null}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="no-print mt-5 grid gap-2 sm:grid-cols-2">
        {onMore ? <button type="button" className="min-h-12 rounded-2xl bg-amber-800 font-extrabold text-white" onClick={onMore}>再多答 4 题</button> : null}
        <button type="button" className="min-h-12 rounded-2xl bg-teal-800 font-extrabold text-white" onClick={onPlan}>生成 7 天补漏计划</button>
        {report.subjectId === 'english' ? (
          <button type="button" className="min-h-12 rounded-2xl bg-white font-extrabold ring-1 ring-stone-200" onClick={() => onVocab(report.path.map((item) => item.id))}>
            用课本词表闯关
          </button>
        ) : null}
        <button type="button" className="min-h-12 rounded-2xl bg-white font-extrabold ring-1 ring-stone-200" onClick={onWrongs}>错题本</button>
        <button type="button" className="min-h-12 rounded-2xl bg-white font-extrabold ring-1 ring-stone-200" onClick={download}>导出 JSON</button>
        <button type="button" className="min-h-12 rounded-2xl bg-white font-extrabold ring-1 ring-stone-200" onClick={() => window.print()}>打印</button>
        <button type="button" className="min-h-12 rounded-2xl bg-white font-extrabold ring-1 ring-stone-200" onClick={share}>生成分享图</button>
      </div>
      <p className="mt-4 text-sm leading-6 text-stone-500">
        状态说明：{statusLabel('weak')}是连续没答对并开始回溯；{statusLabel('shaky')}是先错后对；{statusLabel('mastered')}包含直接答对和反推。这是本站的出题规则，不是数据集自带的结论。
      </p>
      <Attribution catalog={catalog} />
    </div>
  );
}

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, line: number) {
  let row = '';
  let top = y;
  for (const ch of text) {
    if (ctx.measureText(row + ch).width > width) {
      ctx.fillText(row, x, top);
      row = ch;
      top += line;
    } else row += ch;
  }
  if (row) ctx.fillText(row, x, top);
}
