import { PYTHON_AGENT_FILES } from './pythonAgents';
import { PYTHON_CORE_FILES } from './pythonCore';
import { PYTHON_RAG_FILES } from './pythonRag';
import type { CodeFile } from './types';

export const ALL_PYTHON_FILES: CodeFile[] = [
  ...PYTHON_CORE_FILES,
  ...PYTHON_AGENT_FILES,
  ...PYTHON_RAG_FILES,
];

export const CATEGORY_LABELS: Record<CodeFile['category'], string> = {
  root: 'Root & Entrypoint',
  llm: 'Inference Layer',
  ingestion: 'PDF Extraction',
  agents: 'Multi-Agent Workflow',
  rag: 'RAG & Vector Store',
  deploy: 'Cloud & Docker Deploy',
};

export const CATEGORY_ORDER: CodeFile['category'][] = [
  'root',
  'llm',
  'ingestion',
  'agents',
  'rag',
  'deploy',
];
