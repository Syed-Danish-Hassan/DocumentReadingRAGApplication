/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { Download } from 'lucide-react';
import { ArchitectureView } from './components/ArchitectureView';
import { CodebaseExplorer } from './components/CodebaseExplorer';
import { EnvConfigurator } from './components/EnvConfigurator';
import { SetupGuideView } from './components/SetupGuideView';
import { WalkthroughView } from './components/WalkthroughView';
import { DEFAULT_ENV_CONFIG, HARDWARE_PRESETS } from './data/configPresets';
import type { EnvConfig } from './data/types';
import { downloadProjectZip } from './utils/exportProject';

type ActiveTab = 'architecture' | 'codebase' | 'configurator' | 'walkthrough' | 'guide';

const NAV_ITEMS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'architecture', label: 'Architecture' },
  { id: 'codebase', label: 'Codebase' },
  { id: 'configurator', label: 'Configurator' },
  { id: 'walkthrough', label: 'Walkthrough' },
  { id: 'guide', label: 'Setup Guide' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('architecture');
  const [selectedFilePath, setSelectedFilePath] = useState<string>('agents/orchestrator.py');
  const [envConfig, setEnvConfig] = useState<EnvConfig>(DEFAULT_ENV_CONFIG);
  const [isExporting, setIsExporting] = useState(false);

  const handleApplyPreset = (presetId: EnvConfig['presetId']) => {
    const preset = HARDWARE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setEnvConfig((prev) => ({
      ...prev,
      ...preset.config,
    }));
  };

  const handleOpenFile = (path: string) => {
    setSelectedFilePath(path);
    setActiveTab('codebase');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDownloadZip = async () => {
    setIsExporting(true);
    try {
      await downloadProjectZip(envConfig);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-[1360px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#architecture"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('architecture');
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            HybridRAG
          </a>

          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-5 md:gap-7 overflow-x-auto no-scrollbar text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'border-[#1D4ED8] text-slate-900'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={isExporting}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExporting ? 'Packaging...' : 'Download .zip'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1360px] mx-auto px-6 py-8 md:py-10">
        {activeTab === 'architecture' && (
          <ArchitectureView
            envConfig={envConfig}
            onOpenFile={handleOpenFile}
            onApplyPreset={handleApplyPreset}
          />
        )}
        {activeTab === 'codebase' && (
          <CodebaseExplorer
            selectedPath={selectedFilePath}
            onSelectPath={setSelectedFilePath}
            envConfig={envConfig}
          />
        )}
        {activeTab === 'configurator' && (
          <EnvConfigurator
            envConfig={envConfig}
            onChange={setEnvConfig}
            onApplyPreset={handleApplyPreset}
          />
        )}
        {activeTab === 'walkthrough' && (
          <WalkthroughView onOpenFile={handleOpenFile} />
        )}
        {activeTab === 'guide' && <SetupGuideView />}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-[1360px] mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>HybridRAG Workbench · Open-Source Python Multi-Agent RAG Blueprint</span>
          <button
            type="button"
            onClick={() => handleOpenFile('requirements.txt')}
            className="hover:text-slate-900 transition-colors cursor-pointer"
          >
            View requirements.txt
          </button>
        </div>
      </footer>
    </div>
  );
}
