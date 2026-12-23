import { useMemo, useState } from 'react';
import { Download, FileCode2, Search } from 'lucide-react';
import { ALL_PYTHON_FILES, CATEGORY_LABELS, CATEGORY_ORDER } from '../data/pythonProject';
import { generateEnvFile } from '../data/configPresets';
import type { CodeFile, EnvConfig } from '../data/types';
import { downloadTextFile } from '../utils/exportProject';
import { CopyButton } from './CopyButton';

interface CodebaseExplorerProps {
  selectedPath: string;
  onSelectPath: (path: string) => void;
  envConfig: EnvConfig;
}

export function CodebaseExplorer({
  selectedPath,
  onSelectPath,
  envConfig,
}: CodebaseExplorerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [useGeneratedEnv, setUseGeneratedEnv] = useState(true);

  const filteredFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ALL_PYTHON_FILES;
    return ALL_PYTHON_FILES.filter(
      (f) =>
        f.path.toLowerCase().includes(q) ||
        f.summary.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const activeFile: CodeFile =
    ALL_PYTHON_FILES.find((f) => f.path === selectedPath) ?? ALL_PYTHON_FILES[0];

  const displayedContent =
    activeFile.path === '.env.example' && useGeneratedEnv
      ? generateEnvFile(envConfig)
      : activeFile.content;

  const lineCount = displayedContent.split('\n').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Modular Python Codebase
          </h1>
          <p className="text-sm text-slate-600">
            {ALL_PYTHON_FILES.length} source files covering LangGraph orchestration, PyMuPDF + pdfplumber parsing, ChromaDB/FAISS storage, and Streamlit UI.
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[680px]">
        {/* File Tree Sidebar */}
        <aside className="lg:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col bg-slate-50/70">
          <div className="p-3 border-b border-slate-200">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter files..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div className="overflow-y-auto workbench-scroll flex-1 p-3 space-y-5 max-h-[300px] lg:max-h-[640px]">
            {CATEGORY_ORDER.map((cat) => {
              const items = filteredFiles.filter((f) => f.category === cat);
              if (items.length === 0) return null;
              return (
                <div key={cat} className="space-y-1">
                  <div className="px-2 pb-1 text-[11px] font-semibold text-slate-500">
                    {CATEGORY_LABELS[cat]}
                  </div>
                  {items.map((file) => {
                    const isSelected = file.path === activeFile.path;
                    return (
                      <button
                        key={file.path}
                        type="button"
                        onClick={() => onSelectPath(file.path)}
                        className={`w-full text-left flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs font-mono transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#1D4ED8]/10 text-[#1D4ED8] font-medium'
                            : 'text-slate-700 hover:bg-slate-200/60'
                        }`}
                      >
                        <FileCode2 className="w-3.5 h-3.5 shrink-0 opacity-75" />
                        <span className="truncate">{file.path}</span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
            {filteredFiles.length === 0 && (
              <p className="text-xs text-slate-500 px-2 py-4">
                No files match &ldquo;{searchQuery}&rdquo;.
              </p>
            )}
          </div>
        </aside>

        {/* Code Viewer Pane */}
        <section className="lg:col-span-9 flex flex-col min-w-0">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-white">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-mono font-semibold text-sm text-slate-900 truncate">
                  {activeFile.path}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums shrink-0">{lineCount} lines</span>
                <span aria-hidden="true">·</span>
                <span className="shrink-0">{activeFile.language}</span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5 truncate">{activeFile.summary}</p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeFile.path === '.env.example' && (
                <div className="flex items-center p-0.5 bg-slate-100 rounded-md mr-1">
                  <button
                    type="button"
                    onClick={() => setUseGeneratedEnv(false)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                      !useGeneratedEnv ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    Template
                  </button>
                  <button
                    type="button"
                    onClick={() => setUseGeneratedEnv(true)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                      useGeneratedEnv ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    Active Preset
                  </button>
                </div>
              )}
              <CopyButton text={displayedContent} />
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    activeFile.path === '.env.example' && useGeneratedEnv ? '.env' : activeFile.name,
                    displayedContent
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>
            </div>
          </div>

          <div className="flex-1 bg-[#0F172A] text-slate-100 overflow-auto dark-scroll max-h-[620px]">
            <pre className="p-5 text-[12.5px] leading-[1.65] font-mono">
              <code>
                {displayedContent.split('\n').map((line, i) => (
                  <div key={i} className="table-row">
                    <span className="table-cell pr-5 text-right select-none text-slate-500 tabular-nums w-10">
                      {i + 1}
                    </span>
                    <span className="table-cell whitespace-pre">{line || ' '}</span>
                  </div>
                ))}
              </code>
            </pre>
          </div>
        </section>
      </div>
    </div>
  );
}
