import { useEffect, useState } from 'react';
import { DEPLOYMENT_GUIDES } from '../data/setupGuides';
import { CopyButton } from './CopyButton';

const STORAGE_KEY = 'hybridrag_guide_checks_v1';

export function SetupGuideView() {
  const [activeGuideId, setActiveGuideId] = useState<'colab' | 'kaggle' | 'local' | 'migrate'>(
    'colab'
  );
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(checkedSteps));
    } catch {
      // Ignore storage quota errors
    }
  }, [checkedSteps]);

  const guide =
    DEPLOYMENT_GUIDES.find((g) => g.id === activeGuideId) ?? DEPLOYMENT_GUIDES[0];

  const completedCount = guide.steps.filter((s) => checkedSteps[s.id]).length;

  const toggleStep = (id: string) => {
    setCheckedSteps((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-8">
      <div className="space-y-1 max-w-3xl">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Cloud Setup &amp; Local Migration Guide
        </h1>
        <p className="text-sm text-slate-600">
          Run the project on a free Colab or Kaggle GPU instance with public tunneling, then move the exact same codebase and indexed vectors to a private local server.
        </p>
      </div>

      {/* Platform Switcher */}
      <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {DEPLOYMENT_GUIDES.map((g) => {
          const isActive = g.id === activeGuideId;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => setActiveGuideId(g.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {g.label}
            </button>
          );
        })}
      </div>

      {/* Active Guide Panel */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex flex-wrap items-baseline justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-slate-900">{guide.label}</h2>
            <p className="text-sm text-slate-600">{guide.subtitle}</p>
            <p className="text-xs text-slate-500 pt-0.5">{guide.hardwareNote}</p>
          </div>
          <span className="text-xs font-mono text-slate-600 tabular-nums shrink-0">
            {completedCount} / {guide.steps.length} checked
          </span>
        </div>

        <ol className="divide-y divide-slate-100">
          {guide.steps.map((step, index) => {
            const done = Boolean(checkedSteps[step.id]);
            return (
              <li key={step.id} className="px-6 py-5 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={done}
                      onChange={() => toggleStep(step.id)}
                      className="mt-1 rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
                    />
                    <div className="space-y-0.5">
                      <div
                        className={`text-sm font-semibold ${
                          done ? 'text-slate-400 line-through' : 'text-slate-900'
                        }`}
                      >
                        {String(index + 1).padStart(2, '0')}. {step.title}
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {step.description}
                      </p>
                    </div>
                  </label>
                  {step.command && <CopyButton text={step.command} />}
                </div>

                {step.command && (
                  <pre className="ml-7 p-4 bg-[#0F172A] text-slate-100 rounded-lg text-[12px] leading-relaxed font-mono overflow-x-auto dark-scroll">
                    <code>{step.command}</code>
                  </pre>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
