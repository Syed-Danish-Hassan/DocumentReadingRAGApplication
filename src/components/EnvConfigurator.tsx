import { useMemo } from 'react';
import { Download } from 'lucide-react';
import {
  estimateModelVram,
  generateEnvFile,
  HARDWARE_PRESETS,
  MODEL_CATALOG,
} from '../data/configPresets';
import type { EnvConfig } from '../data/types';
import { downloadTextFile } from '../utils/exportProject';
import { CopyButton } from './CopyButton';

interface EnvConfiguratorProps {
  envConfig: EnvConfig;
  onChange: (next: EnvConfig) => void;
  onApplyPreset: (presetId: EnvConfig['presetId']) => void;
}

export function EnvConfigurator({ envConfig, onChange, onApplyPreset }: EnvConfiguratorProps) {
  const activePreset =
    HARDWARE_PRESETS.find((p) => p.id === envConfig.presetId) ?? HARDWARE_PRESETS[0];

  const envText = useMemo(() => generateEnvFile(envConfig), [envConfig]);

  const visionModels = MODEL_CATALOG.filter((m) => m.role === 'vision');
  const textModels = MODEL_CATALOG.filter((m) => m.role === 'text');
  const embeddingModels = MODEL_CATALOG.filter((m) => m.role === 'embedding');

  const vramBreakdown = useMemo(() => {
    const vision = estimateModelVram(envConfig.visionModel);
    const table = estimateModelVram(envConfig.tableModel);
    const text = estimateModelVram(envConfig.textModel);
    const orchestrator = estimateModelVram(envConfig.orchestratorModel);
    const embedding =
      envConfig.embeddingBackend === 'huggingface'
        ? estimateModelVram(envConfig.embeddingModel)
        : estimateModelVram(envConfig.embeddingModel);
    const kvOverhead = envConfig.contextWindow >= 16384 ? 2.4 : envConfig.contextWindow >= 12288 ? 1.6 : 1.0;

    // Sequential mode swaps active LLM in VRAM while keeping embeddings warm
    const peakSequential = Math.max(vision, table, text, orchestrator) + embedding + kvOverhead;
    const diskTotal = vision + table + text + orchestrator + embedding;
    const budget = activePreset.vramGb;
    const utilizationPct = Math.min(100, (peakSequential / budget) * 100);
    const fitsComfortably = peakSequential <= budget * 0.85;
    const fitsTight = peakSequential <= budget;

    return {
      rows: [
        { label: 'Vision Agent', model: envConfig.visionModel, gb: vision },
        { label: 'Table Agent', model: envConfig.tableModel, gb: table },
        { label: 'Text Agent', model: envConfig.textModel, gb: text },
        { label: 'Orchestrator', model: envConfig.orchestratorModel, gb: orchestrator },
        { label: 'Embeddings', model: envConfig.embeddingModel, gb: embedding },
        { label: 'KV Cache Est.', model: `${envConfig.contextWindow} ctx`, gb: kvOverhead },
      ],
      peakSequential,
      diskTotal,
      budget,
      utilizationPct,
      statusLabel: fitsComfortably
        ? 'Comfortable fit (sequential mode)'
        : fitsTight
          ? 'Tight fit — consider lowering context'
          : 'Exceeds preset VRAM budget',
      statusColor: fitsComfortably
        ? 'text-emerald-700'
        : fitsTight
          ? 'text-amber-700'
          : 'text-red-700',
      barColor: fitsComfortably
        ? 'bg-[#1D4ED8]'
        : fitsTight
          ? 'bg-amber-600'
          : 'bg-red-600',
    };
  }, [envConfig, activePreset]);

  const update = <K extends keyof EnvConfig>(key: K, value: EnvConfig[K]) => {
    onChange({ ...envConfig, [key]: value });
  };

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Environment &amp; Hardware Configurator
        </h1>
        <p className="text-sm text-slate-600">
          Externalize every endpoint, quantized model tag, and storage path into <code className="font-mono text-[13px] bg-slate-100 px-1.5 py-0.5 rounded">.env</code> to move cleanly from Colab/Kaggle to your local server.
        </p>
      </div>

      {/* Preset Segmented Row */}
      <div className="flex flex-wrap gap-2">
        {HARDWARE_PRESETS.map((preset) => {
          const isActive = preset.id === envConfig.presetId;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApplyPreset(preset.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              {preset.name} ({preset.vramGb} GB)
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Form Controls */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          {/* Inference Backend */}
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Inference Backend</h2>
            <div className="inline-flex p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => update('llmBackend', 'ollama')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  envConfig.llmBackend === 'ollama'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Ollama
              </button>
              <button
                type="button"
                onClick={() => update('llmBackend', 'openai')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  envConfig.llmBackend === 'openai'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                OpenAI-Compatible (vLLM / LM Studio)
              </button>
            </div>

            {envConfig.llmBackend === 'ollama' ? (
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600">OLLAMA_BASE_URL</span>
                <input
                  type="text"
                  value={envConfig.ollamaBaseUrl}
                  onChange={(e) => update('ollamaBaseUrl', e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
                />
              </label>
            ) : (
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600">OPENAI_BASE_URL</span>
                <input
                  type="text"
                  value={envConfig.openaiBaseUrl}
                  onChange={(e) => update('openaiBaseUrl', e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
                />
              </label>
            )}
          </div>

          {/* Agent Model Assignment */}
          <div className="pt-5 border-t border-slate-100 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">Agent Model Assignments</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600">Vision &amp; Chart Agent</span>
                <select
                  value={envConfig.visionModel}
                  onChange={(e) => update('visionModel', e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
                >
                  {visionModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.id} (~{m.vramGb} GB)
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600">Table Extraction Agent</span>
                <select
                  value={envConfig.tableModel}
                  onChange={(e) => update('tableModel', e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
                >
                  {textModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.id} (~{m.vramGb} GB)
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600">Text &amp; Narrative Agent</span>
                <select
                  value={envConfig.textModel}
                  onChange={(e) => update('textModel', e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
                >
                  {textModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.id} (~{m.vramGb} GB)
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600">Orchestrator / Synthesis</span>
                <select
                  value={envConfig.orchestratorModel}
                  onChange={(e) => update('orchestratorModel', e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
                >
                  {textModels.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.id} (~{m.vramGb} GB)
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* Embeddings & Vector Store */}
          <div className="pt-5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-900 block">Embeddings</span>
              <select
                value={envConfig.embeddingModel}
                onChange={(e) => {
                  const chosen = e.target.value;
                  update('embeddingModel', chosen);
                  onChange({
                    ...envConfig,
                    embeddingModel: chosen,
                    embeddingBackend: chosen === 'nomic-embed-text' ? 'ollama' : 'huggingface',
                  });
                }}
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/30 focus:border-[#1D4ED8]"
              >
                {embeddingModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.id} ({m.quant})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-900 block">Vector Store</span>
              <div className="flex p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => update('vectorDbBackend', 'chroma')}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    envConfig.vectorDbBackend === 'chroma'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  ChromaDB
                </button>
                <button
                  type="button"
                  onClick={() => update('vectorDbBackend', 'faiss')}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    envConfig.vectorDbBackend === 'faiss'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  FAISS
                </button>
              </div>
            </div>
          </div>

          {/* Pipeline Parameters */}
          <div className="pt-5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 tabular-nums">
                Chunk Size ({envConfig.chunkSize})
              </span>
              <input
                type="range"
                min={400}
                max={2000}
                step={50}
                value={envConfig.chunkSize}
                onChange={(e) => update('chunkSize', Number(e.target.value))}
                className="w-full accent-[#1D4ED8]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 tabular-nums">
                Overlap ({envConfig.chunkOverlap})
              </span>
              <input
                type="range"
                min={0}
                max={400}
                step={20}
                value={envConfig.chunkOverlap}
                onChange={(e) => update('chunkOverlap', Number(e.target.value))}
                className="w-full accent-[#1D4ED8]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-600 tabular-nums">
                Top-K Retrieval ({envConfig.topK})
              </span>
              <input
                type="range"
                min={3}
                max={20}
                step={1}
                value={envConfig.topK}
                onChange={(e) => update('topK', Number(e.target.value))}
                className="w-full accent-[#1D4ED8]"
              />
            </label>
          </div>

          <div className="pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={envConfig.enableContextualHeaders}
                onChange={(e) => update('enableContextualHeaders', e.target.checked)}
                className="rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
              />
              <span>Generate LLM contextual headers per page</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={envConfig.streamlitEnableTunnel}
                onChange={(e) => update('streamlitEnableTunnel', e.target.checked)}
                className="rounded border-slate-300 text-[#1D4ED8] focus:ring-[#1D4ED8]"
              />
              <span>Enable cloud tunnel for Streamlit (STREAMLIT_ENABLE_TUNNEL)</span>
            </label>
          </div>
        </div>

        {/* Right Column: VRAM Footprint + Live .env Preview */}
        <div className="xl:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">VRAM Budget Estimate</h2>
              <span className="font-mono text-xs text-slate-600 tabular-nums">
                {vramBreakdown.peakSequential.toFixed(1)} / {vramBreakdown.budget} GB
              </span>
            </div>

            <div className="space-y-2">
              <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-200 ${vramBreakdown.barColor}`}
                  style={{ width: `${vramBreakdown.utilizationPct}%` }}
                />
              </div>
              <p className={`text-xs font-medium ${vramBreakdown.statusColor}`}>
                {vramBreakdown.statusLabel}
              </p>
            </div>

            <div className="pt-2 space-y-2 border-t border-slate-100 text-xs">
              {vramBreakdown.rows.map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-2">
                  <span className="text-slate-600">{row.label}</span>
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-slate-500 truncate max-w-[165px]">
                      {row.model}
                    </span>
                    <span className="font-mono text-slate-900 tabular-nums w-12 text-right">
                      {row.gb.toFixed(1)} GB
                    </span>
                  </div>
                </div>
              ))}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>Combined disk footprint (all models pulled)</span>
                <span className="font-mono tabular-nums text-slate-800 font-medium">
                  {vramBreakdown.diskTotal.toFixed(1)} GB
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
              <span className="font-mono text-xs font-semibold text-slate-900">.env preview</span>
              <div className="flex items-center gap-2">
                <CopyButton text={envText} />
                <button
                  type="button"
                  onClick={() => downloadTextFile('.env', envText)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Save .env</span>
                </button>
              </div>
            </div>
            <pre className="p-4 bg-[#0F172A] text-slate-100 text-[12px] leading-relaxed font-mono overflow-auto dark-scroll max-h-[340px]">
              <code>{envText}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
