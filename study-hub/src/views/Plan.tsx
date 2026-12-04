import { TopBar } from '../components';
import { StatusPill } from '../components';
import type { Report } from '../types';

export function PlanView({ report, onBack }: { report: Report; onBack: () => void }) {
  return (
    <div>
      <TopBar title="7 天补漏" kicker={report.targetName} onBack={onBack} />
      <p className="text-stone-600">按诊断路径从低年级排过来。每天先看这一节在数据集里的说明，再回到诊断里做一题。</p>
      <ol className="mt-4 space-y-3">
        {report.plan.map((day) => (
          <li key={day.day} className="rounded-3xl bg-white p-4 ring-1 ring-stone-200">
            <h2 className="text-lg font-extrabold">第 {day.day} 天</h2>
            {!day.items.length ? <p className="mt-1 text-stone-500">今天没有要补的知识点。</p> : null}
            <ul className="mt-2 space-y-2">
              {day.items.map((item) => (
                <li key={item.id}>
                  <p className="font-bold">
                    {item.name} <StatusPill status={item.status} />
                  </p>
                  <p className="text-sm text-stone-500">{item.chapter}</p>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
