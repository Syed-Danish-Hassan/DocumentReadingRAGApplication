export type FileCategory = 'root' | 'llm' | 'ingestion' | 'agents' | 'rag' | 'deploy';

export interface CodeFile {
  path: string;
  name: string;
  category: FileCategory;
  language: 'python' | 'yaml' | 'env' | 'markdown' | 'dockerfile' | 'text';
  summary: string;
  content: string;
}

export type LLMBackend = 'ollama' | 'openai';
export type EmbeddingBackend = 'huggingface' | 'ollama';
export type VectorStoreBackend = 'chroma' | 'faiss';
export type PresetId = 'colab_t4' | 'kaggle_dual_t4' | 'local_4090' | 'local_workstation' | 'apple_silicon';

export interface EnvConfig {
  presetId: PresetId;
  appEnv: 'cloud_colab' | 'cloud_kaggle' | 'local_server';
  llmBackend: LLMBackend;
  ollamaBaseUrl: string;
  openaiBaseUrl: string;
  openaiApiKey: string;
  visionModel: string;
  tableModel: string;
  textModel: string;
  orchestratorModel: string;
  embeddingBackend: EmbeddingBackend;
  embeddingModel: string;
  vectorDbBackend: VectorStoreBackend;
  chromaPersistDir: string;
  faissIndexDir: string;
  uploadDir: string;
  chunkSize: number;
  chunkOverlap: number;
  topK: number;
  maxPagesPerFile: number;
  contextWindow: number;
  visionMaxDim: number;
  enableContextualHeaders: boolean;
  streamlitEnableTunnel: boolean;
  streamlitServerPort: number;
}

export interface HardwarePreset {
  id: PresetId;
  name: string;
  platform: string;
  vramGb: number;
  notes: string;
  recommendedConcurrency: string;
  config: Partial<EnvConfig>;
}

export interface ModelSpec {
  id: string;
  family: string;
  role: 'vision' | 'text' | 'embedding';
  vramGb: number;
  quant: string;
  note: string;
}

export interface AgentNode {
  id: string;
  title: string;
  role: string;
  stage: 'Ingestion' | 'Processing' | 'Indexing' | 'Synthesis';
  primaryFile: string;
  defaultColabModel: string;
  defaultLocalModel: string;
  inputContract: string;
  outputContract: string;
  description: string;
  responsibilities: string[];
  x: number;
  y: number;
}

export interface WalkthroughStep {
  id: string;
  stepNumber: string;
  title: string;
  stage: string;
  modulePath: string;
  summary: string;
  inputLabel: string;
  inputContent: string;
  outputLabel: string;
  outputContent: string;
  outputFormat: 'text' | 'json' | 'markdown';
}
