import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { AGENT_NODES, HARDWARE_PRESETS } from '../data/configPresets';
import type { AgentNode, EnvConfig } from '../data/types';

interface ArchitectureViewProps {
  envConfig: EnvConfig;
  onOpenFile: (path: string) => void;
  onApplyPreset: (presetId: EnvConfig['presetId']) => void;
}

const NODE_WIDTH = 205;
const NODE_HEIGHT = 86;

const EDGES: Array<{ from: string; to: string; label?: string }> = [
  { from: 'pdf_loader', to: 'text_agent' },
  { from: 'pdf_loader', to: 'table_agent', label: 'if tables' },
  { from: 'pdf_loader', to: 'vision_agent', label: 'if figures' },
  { from: 'text_agent', to: 'vectorstore' },
  { from: 'table_agent', to: 'vectorstore' },
  { from: 'vision_agent', to: 'vectorstore' },
  { from: 'vectorstore', to: 'orchestrator', label: 'top-K' },
];

export function ArchitectureView({ envConfig, onOpenFile, onApplyPreset }: ArchitectureViewProps) {
  const [selectedId, setSelectedId] = useState<string>('orchestrator');
  const selectedNode: AgentNode =
    AGENT_NODES.find((node) => node.id === selectedId) ?? AGENT_NODES[0];

  const getActiveModel = (node: AgentNode): string => {
    switch (node.id) {
      case 'vision_agent':
        return envConfig.visionModel;
      case 'table_agent':
        return envConfig.tableModel;
      case 'text_agent':
        return envConfig.textModel;
      case 'orchestrator':
        return envConfig.orchestratorModel;
      case 'vectorstore':
        return `${envConfig.vectorDbBackend} · ${envConfig.embeddingModel}`;
      default:
        return node.defaultColabModel;
    }
  };

  return (
    <div className="space-y-10">
      {/* Opening Hero Statement */}
      <div className="max-w-3xl space-y-3">
        <p className="text-xs font-medium text-slate-500">
          LangGraph Multi-Agent Architecture · Python 3.11+ · Ollama &amp; OpenAI-Compatible
        </p>
        <h1 className="text-3xl md:text-4xl font-semibold tracking-tight text-slate-900 text-balance">
          Hybrid Cloud-to-Local Multi-Agent RAG
        </h1>
        <p className="text-base leading-relaxed text-slate-600 max-w-[68ch]">
          Ingest full-length books and technical manuals across four specialized open-source agents.
          Prototype immediately on a free Google Colab T4 or Kaggle dual-T4 notebook, then migrate the
          identical Python codebase to a local GPU server by editing only <code className="font-mono text-[13px] text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded">.env</code>.
        </p>
      </div>

      {/* Interactive DAG + Inspector Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-6 flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Orchestrated Workflow Graph
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Select any node to inspect its state contract, active model, and source module.
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              Backend: {envConfig.llmBackend} · Store: {envConfig.vectorDbBackend}
            </span>
          </div>

          <div className="mt-5 overflow-x-auto workbench-scroll flex-1 flex items-center">
            <svg
              viewBox="0 0 1090 415"
              className="w-full min-w-[760px] h-auto select-none"
              role="img"
              aria-label="Multi-agent RAG LangGraph pipeline diagram"
            >
              <defs>
                <marker
                  id="arrow-slate"
                  markerWidth="8"
                  markerHeight="8"
                  refX="7"
                  refY="4"
                  orient="auto"
                >
                  <path d="M0,1 L7,4 L0,7 Z" fill="#94A3B8" />
                </marker>
                <marker
                  id="arrow-blue"
                  markerWidth="8"
                  markerHeight="8"
                  refX="7"
                  refY="4"
                  orient="auto"
                >
                  <path d="M0,1 L7,4 L0,7 Z" fill="#1D4ED8" />
                </marker>
              </defs>

              {/* Column stage labels */}
              <text x="142" y="24" textAnchor="middle" className="fill-slate-400 text-[11px] font-medium">
                01. Ingestion
              </text>
              <text x="412" y="24" textAnchor="middle" className="fill-slate-400 text-[11px] font-medium">
                02. Specialized Agents
              </text>
              <text x="692" y="24" textAnchor="middle" className="fill-slate-400 text-[11px] font-medium">
                03. Vector Index
              </text>
              <text x="947" y="24" textAnchor="middle" className="fill-slate-400 text-[11px] font-medium">
                04. Synthesis
              </text>

              {/* Curved edges */}
              {EDGES.map((edge) => {
                const src = AGENT_NODES.find((n) => n.id === edge.from)!;
                const dst = AGENT_NODES.find((n) => n.id === edge.to)!;
                const x1 = src.x + NODE_WIDTH;
                const y1 = src.y + NODE_HEIGHT / 2;
                const x2 = dst.x;
                const y2 = dst.y + NODE_HEIGHT / 2;
                const mx = (x1 + x2) / 2;
                const highlighted = selectedId === edge.from || selectedId === edge.to;
                return (
                  <g key={`${edge.from}-${edge.to}`}>
                    <path
                      d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2 - 2} ${y2}`}
                      fill="none"
                      stroke={highlighted ? '#1D4ED8' : '#CBD5E1'}
                      strokeWidth={highlighted ? 2 : 1.5}
                      markerEnd={highlighted ? 'url(#arrow-blue)' : 'url(#arrow-slate)'}
                    />
                    {edge.label && (
                      <text
                        x={mx}
                        y={(y1 + y2) / 2 - 6}
                        textAnchor="middle"
                        className="fill-slate-500 text-[10px] font-mono"
                      >
                        {edge.label}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Nodes */}
              {AGENT_NODES.map((node) => {
                const isSelected = node.id === selectedId;
                return (
                  <g
                    key={node.id}
                    transform={`translate(${node.x}, ${node.y})`}
                    onClick={() => setSelectedId(node.id)}
                    className="cursor-pointer"
                  >
                    <rect
                      width={NODE_WIDTH}
                      height={NODE_HEIGHT}
                      rx={10}
                      fill={isSelected ? '#EFF6FF' : '#FFFFFF'}
                      stroke={isSelected ? '#1D4ED8' : '#CBD5E1'}
                      strokeWidth={isSelected ? 1.75 : 1}
                    />
                    <text
                      x={14}
                      y={26}
                      className={`text-[13px] font-semibold ${isSelected ? 'fill-[#1D4ED8]' : 'fill-slate-900'}`}
                    >
                      {node.title}
                    </text>
                    <text x={14} y={45} className="fill-slate-500 text-[11px]">
                      {node.role}
                    </text>
                    <text
                      x={14}
                      y={68}
                      className="fill-slate-600 text-[10px] font-mono"
                    >
                      {node.primaryFile}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Selected Node Details Panel */}
        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="space-y-1">
              <p className="text-xs text-slate-500">
                {selectedNode.stage} · <span className="font-mono">{selectedNode.primaryFile}</span>
              </p>
              <h3 className="text-xl font-semibold text-slate-900">{selectedNode.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed pt-1">
                {selectedNode.description}
              </p>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-2.5 text-sm">
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-slate-500 shrink-0">Active config</span>
                <span className="font-mono text-xs text-slate-900 text-right truncate">
                  {getActiveModel(selectedNode)}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-slate-500 shrink-0">Input</span>
                <span className="font-mono text-xs text-slate-700 text-right">
                  {selectedNode.inputContract}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-slate-500 shrink-0">Output</span>
                <span className="font-mono text-xs text-slate-700 text-right">
                  {selectedNode.outputContract}
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-2">
              <h4 className="text-xs font-semibold text-slate-900">Key Responsibilities</h4>
              <ul className="space-y-1.5 text-sm text-slate-600">
                {selectedNode.responsibilities.map((item) => (
                  <li key={item} className="leading-snug flex gap-2">
                    <span className="text-slate-400 select-none">–</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenFile(selectedNode.primaryFile)}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer"
          >
            <span>Open {selectedNode.primaryFile}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Hardware Scaling Matrix */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Environment Scaling Profiles
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Swap profiles below to update your downloadable <code className="font-mono">.env</code> and VRAM budget without touching core code.
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-3 px-6">Profile</th>
                <th className="py-3 px-4">VRAM</th>
                <th className="py-3 px-4">Vision Agent</th>
                <th className="py-3 px-4">Table Agent</th>
                <th className="py-3 px-4">Text Agent</th>
                <th className="py-3 px-4">Orchestrator</th>
                <th className="py-3 px-4">Backend</th>
                <th className="py-3 px-6 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {HARDWARE_PRESETS.map((preset) => {
                const isActive = preset.id === envConfig.presetId;
                return (
                  <tr
                    key={preset.id}
                    className={`border-b border-slate-100 last:border-b-0 transition-colors ${
                      isActive ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3 px-6">
                      <div className="font-medium text-slate-900">{preset.name}</div>
                      <div className="text-xs text-slate-500">{preset.platform}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {preset.vramGb} GB
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {preset.config.visionModel}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {preset.config.tableModel}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {preset.config.textModel}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {preset.config.orchestratorModel}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {preset.config.llmBackend}
                    </td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onApplyPreset(preset.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          isActive
                            ? 'text-[#1D4ED8] bg-blue-100/80'
                            : 'text-slate-700 bg-slate-100 hover:bg-slate-200'
                        }`}
                      >
                        {isActive ? 'Active' : 'Apply Preset'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
