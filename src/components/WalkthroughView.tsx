import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { WALKTHROUGH_STEPS } from '../data/configPresets';
import { CopyButton } from './CopyButton';

interface WalkthroughViewProps {
  onOpenFile: (path: string) => void;
}

export function WalkthroughView({ onOpenFile }: WalkthroughViewProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const step = WALKTHROUGH_STEPS[activeIdx];

  return (
    <div className="space-y-8">
      <div className="space-y-1 max-w-3xl">
        <p className="text-xs text-slate-500">
          Illustrative Pipeline Walkthrough · Actual Python Data Contracts
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          From Uploaded PDF to Grounded Citation
        </h1>
        <p className="text-sm text-slate-600">
          Step through how a complex technical page with prose, a multi-page table, and a vector chart flows through the LangGraph pipeline and ChromaDB/FAISS index.
        </p>
      </div>

      {/* Horizontal Stepper */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {WALKTHROUGH_STEPS.map((item, idx) => {
          const isActive = idx === activeIdx;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                isActive
                  ? 'bg-blue-50/70 border-[#1D4ED8]'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-baseline justify-between text-xs">
                <span className={`font-mono font-semibold ${isActive ? 'text-[#1D4ED8]' : 'text-slate-400'}`}>
                  {item.stepNumber}
                </span>
                <span className="text-slate-500">{item.stage}</span>
              </div>
              <div className="mt-2 text-sm font-semibold text-slate-900 leading-snug">
                {item.title}
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Stage Detail */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="space-y-1 max-w-2xl">
            <div className="text-xs text-slate-500">
              Stage {step.stepNumber} · <span className="font-mono text-slate-700">{step.modulePath}</span>
            </div>
            <h2 className="text-xl font-semibold text-slate-900">{step.title}</h2>
            <p className="text-sm text-slate-600 leading-relaxed pt-1">{step.summary}</p>
          </div>
          <button
            type="button"
            onClick={() => onOpenFile(step.modulePath)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1D4ED8] bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Inspect {step.modulePath}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-2 min-w-0">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-700">{step.inputLabel}</h3>
              <CopyButton text={step.inputContent} />
            </div>
            <pre className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-[12px] leading-relaxed font-mono text-slate-800 overflow-auto workbench-scroll min-h-[220px]">
              <code>{step.inputContent}</code>
            </pre>
          </div>

          <div className="space-y-2 min-w-0">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-700">{step.outputLabel}</h3>
              <CopyButton text={step.outputContent} />
            </div>
            <pre className="p-4 bg-[#0F172A] rounded-lg text-[12px] leading-relaxed font-mono text-slate-100 overflow-auto dark-scroll min-h-[220px]">
              <code>{step.outputContent}</code>
            </pre>
          </div>
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setActiveIdx((prev) => Math.max(0, prev - 1))}
            disabled={activeIdx === 0}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Previous Step
          </button>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {activeIdx + 1} / {WALKTHROUGH_STEPS.length}
          </span>
          <button
            type="button"
            onClick={() =>
              setActiveIdx((prev) => Math.min(WALKTHROUGH_STEPS.length - 1, prev + 1))
            }
            disabled={activeIdx === WALKTHROUGH_STEPS.length - 1}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            Next Step
          </button>
        </div>
      </div>
    </div>
  );
}
