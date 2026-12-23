import type { AgentNode, EnvConfig, HardwarePreset, ModelSpec, WalkthroughStep } from './types';

export const MODEL_CATALOG: ModelSpec[] = [
  { id: 'qwen2.5vl:3b', family: 'Qwen 2.5 VL', role: 'vision', vramGb: 3.2, quant: 'Q4_K_M', note: 'Lightweight VLM ideal for free T4 GPUs' },
  { id: 'qwen2.5vl:7b', family: 'Qwen 2.5 VL', role: 'vision', vramGb: 6.0, quant: 'Q4_K_M', note: 'Strong dense chart/OCR fidelity for 24 GB+ GPUs' },
  { id: 'llama3.2-vision:11b', family: 'Llama 3.2 Vision', role: 'vision', vramGb: 7.9, quant: 'Q4_K_M', note: 'High-accuracy diagram reasoning for local servers' },
  { id: 'qwen2.5:3b', family: 'Qwen 2.5', role: 'text', vramGb: 2.0, quant: 'Q4_K_M', note: 'Fast quantized model for table normalization on T4' },
  { id: 'llama3.2:3b', family: 'Llama 3.2', role: 'text', vramGb: 2.2, quant: 'Q4_K_M', note: 'Compact prose/narrative processor for fast ingestion' },
  { id: 'qwen2.5:7b', family: 'Qwen 2.5', role: 'text', vramGb: 4.9, quant: 'Q4_K_M', note: 'Strong grounded synthesis default on 16 GB VRAM' },
  { id: 'llama3.1:8b', family: 'Llama 3.1', role: 'text', vramGb: 5.2, quant: 'Q4_K_M', note: 'Balanced general reasoning for 24 GB GPUs' },
  { id: 'qwen2.5:14b', family: 'Qwen 2.5', role: 'text', vramGb: 9.2, quant: 'Q4_K_M', note: 'High-precision table & citation synthesis (24 GB+)' },
  { id: 'qwen2.5:32b', family: 'Qwen 2.5', role: 'text', vramGb: 19.8, quant: 'Q4_K_M', note: 'Workstation-grade synthesis for 48 GB+ VRAM' },
  { id: 'BAAI/bge-small-en-v1.5', family: 'BGE Small', role: 'embedding', vramGb: 0.4, quant: 'FP16/CPU', note: '384-dim portable HuggingFace embeddings' },
  { id: 'BAAI/bge-base-en-v1.5', family: 'BGE Base', role: 'embedding', vramGb: 0.9, quant: 'FP16/CPU', note: '768-dim higher recall for dense technical manuals' },
  { id: 'nomic-embed-text', family: 'Nomic Embed', role: 'embedding', vramGb: 0.5, quant: 'Ollama', note: '8192-token context embeddings served by Ollama' },
];

export const DEFAULT_ENV_CONFIG: EnvConfig = {
  presetId: 'colab_t4',
  appEnv: 'cloud_colab',
  llmBackend: 'ollama',
  ollamaBaseUrl: 'http://127.0.0.1:11434',
  openaiBaseUrl: 'http://127.0.0.1:8000/v1',
  openaiApiKey: 'not-required-for-local',
  visionModel: 'qwen2.5vl:3b',
  tableModel: 'qwen2.5:3b',
  textModel: 'llama3.2:3b',
  orchestratorModel: 'qwen2.5:7b',
  embeddingBackend: 'huggingface',
  embeddingModel: 'BAAI/bge-small-en-v1.5',
  vectorDbBackend: 'chroma',
  chromaPersistDir: './storage/chroma_db',
  faissIndexDir: './storage/faiss_index',
  uploadDir: './storage/uploads',
  chunkSize: 900,
  chunkOverlap: 160,
  topK: 8,
  maxPagesPerFile: 500,
  contextWindow: 8192,
  visionMaxDim: 1280,
  enableContextualHeaders: false,
  streamlitEnableTunnel: true,
  streamlitServerPort: 8501,
};

export const HARDWARE_PRESETS: HardwarePreset[] = [
  {
    id: 'colab_t4',
    name: 'Google Colab T4',
    platform: 'Free Cloud GPU',
    vramGb: 16,
    notes: 'Sequential LangGraph execution swaps compact 3B-7B Q4 models cleanly inside 16 GB VRAM.',
    recommendedConcurrency: 'Sequential (1 model active)',
    config: {
      presetId: 'colab_t4',
      appEnv: 'cloud_colab',
      llmBackend: 'ollama',
      ollamaBaseUrl: 'http://127.0.0.1:11434',
      visionModel: 'qwen2.5vl:3b',
      tableModel: 'qwen2.5:3b',
      textModel: 'llama3.2:3b',
      orchestratorModel: 'qwen2.5:7b',
      embeddingBackend: 'huggingface',
      embeddingModel: 'BAAI/bge-small-en-v1.5',
      vectorDbBackend: 'chroma',
      contextWindow: 8192,
      visionMaxDim: 1280,
      enableContextualHeaders: false,
      streamlitEnableTunnel: true,
    },
  },
  {
    id: 'kaggle_dual_t4',
    name: 'Kaggle Dual T4',
    platform: 'Free Cloud GPU',
    vramGb: 32,
    notes: 'Two 16 GB T4s let you step up to 7B vision and 14B synthesis with room for larger context windows.',
    recommendedConcurrency: 'Up to 2 models warm',
    config: {
      presetId: 'kaggle_dual_t4',
      appEnv: 'cloud_kaggle',
      llmBackend: 'ollama',
      ollamaBaseUrl: 'http://127.0.0.1:11434',
      visionModel: 'qwen2.5vl:7b',
      tableModel: 'qwen2.5:7b',
      textModel: 'llama3.2:3b',
      orchestratorModel: 'qwen2.5:14b',
      embeddingBackend: 'huggingface',
      embeddingModel: 'BAAI/bge-base-en-v1.5',
      vectorDbBackend: 'chroma',
      contextWindow: 12288,
      visionMaxDim: 1408,
      enableContextualHeaders: true,
      streamlitEnableTunnel: true,
    },
  },
  {
    id: 'local_4090',
    name: 'Local RTX 4090',
    platform: 'Local Server',
    vramGb: 24,
    notes: 'Single-card local workstation running 7B multimodal + 14B synthesis with private LAN access.',
    recommendedConcurrency: 'Warm swap / fast NVMe',
    config: {
      presetId: 'local_4090',
      appEnv: 'local_server',
      llmBackend: 'ollama',
      ollamaBaseUrl: 'http://127.0.0.1:11434',
      visionModel: 'qwen2.5vl:7b',
      tableModel: 'qwen2.5:7b',
      textModel: 'llama3.1:8b',
      orchestratorModel: 'qwen2.5:14b',
      embeddingBackend: 'ollama',
      embeddingModel: 'nomic-embed-text',
      vectorDbBackend: 'chroma',
      contextWindow: 16384,
      visionMaxDim: 1600,
      enableContextualHeaders: true,
      streamlitEnableTunnel: false,
    },
  },
  {
    id: 'local_workstation',
    name: 'Local Dual GPU / vLLM',
    platform: 'Local Server',
    vramGb: 48,
    notes: 'OpenAI-compatible vLLM endpoint serving high-capacity Llama 3.2 Vision and Qwen 2.5 32B.',
    recommendedConcurrency: 'Full multi-model residency',
    config: {
      presetId: 'local_workstation',
      appEnv: 'local_server',
      llmBackend: 'openai',
      openaiBaseUrl: 'http://127.0.0.1:8000/v1',
      visionModel: 'llama3.2-vision:11b',
      tableModel: 'qwen2.5:14b',
      textModel: 'llama3.1:8b',
      orchestratorModel: 'qwen2.5:32b',
      embeddingBackend: 'huggingface',
      embeddingModel: 'BAAI/bge-base-en-v1.5',
      vectorDbBackend: 'faiss',
      contextWindow: 32768,
      visionMaxDim: 1920,
      enableContextualHeaders: true,
      streamlitEnableTunnel: false,
    },
  },
  {
    id: 'apple_silicon',
    name: 'Apple Silicon (36 GB)',
    platform: 'Local Unified Memory',
    vramGb: 36,
    notes: 'Unified memory handles Ollama Q4 models quietly with low power draw and persistent local ChromaDB.',
    recommendedConcurrency: 'Unified pool (~27 GB safe)',
    config: {
      presetId: 'apple_silicon',
      appEnv: 'local_server',
      llmBackend: 'ollama',
      ollamaBaseUrl: 'http://127.0.0.1:11434',
      visionModel: 'llama3.2-vision:11b',
      tableModel: 'qwen2.5:7b',
      textModel: 'llama3.1:8b',
      orchestratorModel: 'qwen2.5:14b',
      embeddingBackend: 'ollama',
      embeddingModel: 'nomic-embed-text',
      vectorDbBackend: 'chroma',
      contextWindow: 16384,
      visionMaxDim: 1536,
      enableContextualHeaders: true,
      streamlitEnableTunnel: false,
    },
  },
];

export function estimateModelVram(modelId: string): number {
  const exact = MODEL_CATALOG.find((m) => m.id === modelId);
  if (exact) return exact.vramGb;
  const lowered = modelId.toLowerCase();
  if (lowered.includes('32b')) return 19.8;
  if (lowered.includes('14b')) return 9.2;
  if (lowered.includes('11b')) return 7.9;
  if (lowered.includes('8b')) return 5.2;
  if (lowered.includes('7b')) return 4.9;
  if (lowered.includes('3b')) return 2.2;
  if (lowered.includes('embed') || lowered.includes('bge')) return 0.5;
  return 4.5;
}

export function generateEnvFile(cfg: EnvConfig): string {
  const lines = [
    '# Generated by HybridRAG Workbench — drop into repository root as .env',
    `APP_ENV=${cfg.appEnv}`,
    '',
    '# Inference Backend: ollama | openai',
    `LLM_BACKEND=${cfg.llmBackend}`,
    `OLLAMA_BASE_URL=${cfg.ollamaBaseUrl}`,
    `OPENAI_BASE_URL=${cfg.openaiBaseUrl}`,
    `OPENAI_API_KEY=${cfg.openaiApiKey}`,
    '',
    '# Per-Agent Open-Source Models',
    `VISION_MODEL=${cfg.visionModel}`,
    `TABLE_MODEL=${cfg.tableModel}`,
    `TEXT_MODEL=${cfg.textModel}`,
    `ORCHESTRATOR_MODEL=${cfg.orchestratorModel}`,
    `LLM_CONTEXT_WINDOW=${cfg.contextWindow}`,
    'LLM_TEMPERATURE=0.1',
    'LLM_REQUEST_TIMEOUT=180',
    'LLM_MAX_RETRIES=2',
    '',
    '# Portable Embeddings',
    `EMBEDDING_BACKEND=${cfg.embeddingBackend}`,
    `EMBEDDING_MODEL=${cfg.embeddingModel}`,
    '',
    '# Persistent Vector Storage',
    `VECTOR_DB_BACKEND=${cfg.vectorDbBackend}`,
    `CHROMA_PERSIST_DIR=${cfg.chromaPersistDir}`,
    'CHROMA_COLLECTION=hybrid_rag_docs',
    `FAISS_INDEX_DIR=${cfg.faissIndexDir}`,
    `UPLOAD_DIR=${cfg.uploadDir}`,
    '',
    '# Parsing & Chunking',
    `CHUNK_SIZE=${cfg.chunkSize}`,
    `CHUNK_OVERLAP=${cfg.chunkOverlap}`,
    `TOP_K_RESULTS=${cfg.topK}`,
    `MAX_PAGES_PER_FILE=${cfg.maxPagesPerFile}`,
    `VISION_MAX_IMAGE_DIM=${cfg.visionMaxDim}`,
    'MIN_IMAGE_AREA_PX=14000',
    'RENDER_VECTOR_CHART_PAGES=true',
    `ENABLE_CONTEXTUAL_HEADERS=${cfg.enableContextualHeaders ? 'true' : 'false'}`,
    '',
    '# Streamlit Web UI',
    `STREAMLIT_ENABLE_TUNNEL=${cfg.streamlitEnableTunnel ? 'true' : 'false'}`,
    'STREAMLIT_SERVER_ADDRESS=0.0.0.0',
    `STREAMLIT_SERVER_PORT=${cfg.streamlitServerPort}`,
  ];
  return lines.join('\n') + '\n';
}

export const AGENT_NODES: AgentNode[] = [
  {
    id: 'pdf_loader',
    title: 'Hybrid PDF Loader',
    role: 'PyMuPDF + pdfplumber',
    stage: 'Ingestion',
    primaryFile: 'ingestion/pdf_loader.py',
    defaultColabModel: 'Deterministic (CPU)',
    defaultLocalModel: 'Deterministic (CPU)',
    inputContract: 'PDF file stream (page-by-page)',
    outputContract: 'DocumentPageBundle',
    description:
      'Streams large books and technical manuals page-by-page to keep RAM low. Extracts font-size heading hints, body text, embedded raster images, vector-chart page renders, and cell-grid tables with continuation detection.',
    responsibilities: [
      'Detect section headings via relative font-size median heuristic',
      'Filter decorative logos/dividers below MIN_IMAGE_AREA_PX',
      'Render vector-rich diagram pages when no raster image is present',
      'Flag multi-page table continuations for header stitching',
    ],
    x: 40,
    y: 165,
  },
  {
    id: 'text_agent',
    title: 'Text & Narrative Agent',
    role: 'Fast Prose Normalization',
    stage: 'Processing',
    primaryFile: 'agents/text_agent.py',
    defaultColabModel: 'llama3.2:3b',
    defaultLocalModel: 'llama3.1:8b',
    inputContract: 'DocumentPageBundle.raw_text',
    outputContract: 'ExtractedArtifact (text)',
    description:
      'Fixes broken PDF hyphenation and spacing artifacts, attaches hierarchical section breadcrumbs, and optionally calls the fast LLM for a compact contextual prefix to boost long-document recall.',
    responsibilities: [
      'Repair line-break hyphenation and excessive whitespace',
      'Prepend Source, Page, and Section heading breadcrumbs',
      'Optional contextual header toggle (ENABLE_CONTEXTUAL_HEADERS)',
    ],
    x: 310,
    y: 45,
  },
  {
    id: 'table_agent',
    title: 'Table Extraction Agent',
    role: 'Grid + Reasoning LLM',
    stage: 'Processing',
    primaryFile: 'agents/table_agent.py',
    defaultColabModel: 'qwen2.5:3b',
    defaultLocalModel: 'qwen2.5:14b',
    inputContract: 'DocumentPageBundle.tables',
    outputContract: 'ExtractedArtifact (table)',
    description:
      'Pairs pdfplumber structural rows with a reasoning-capable open-source LLM so column headers survive multi-page breaks, generating both clean Markdown tables and plain-text row facts.',
    responsibilities: [
      'Re-attach previous page header rows on continued tables',
      'Preserve exact numeric cells and engineering units',
      'Emit deterministic Markdown fallback if LLM request fails',
    ],
    x: 310,
    y: 165,
  },
  {
    id: 'vision_agent',
    title: 'Vision & Chart Agent',
    role: 'Multimodal VLM',
    stage: 'Processing',
    primaryFile: 'agents/vision_agent.py',
    defaultColabModel: 'qwen2.5vl:3b',
    defaultLocalModel: 'llama3.2-vision:11b',
    inputContract: 'DocumentPageBundle.images',
    outputContract: 'ExtractedArtifact (vision)',
    description:
      'Encodes embedded diagrams and rendered charts as resized JPEG data URIs and queries Qwen2.5-VL or Llama 3.2 Vision for axes, units, legends, numeric peaks, and system topology.',
    responsibilities: [
      'Skip decorative assets via SKIP_DECORATIVE guard',
      'Resize images to VISION_MAX_IMAGE_DIM to protect VRAM',
      'Record chart titles, axis units, legends, and trends',
    ],
    x: 310,
    y: 285,
  },
  {
    id: 'vectorstore',
    title: 'Chunker & Vector DB',
    role: 'ChromaDB / FAISS',
    stage: 'Indexing',
    primaryFile: 'rag/vectorstore.py',
    defaultColabModel: 'BAAI/bge-small-en-v1.5',
    defaultLocalModel: 'nomic-embed-text',
    inputContract: 'ExtractedArtifact[]',
    outputContract: 'Persistent local index',
    description:
      'Keeps tables and figure descriptions intact while splitting prose with configurable overlap. Persists vectors and metadata (source, page, modality) to either ChromaDB or FAISS.',
    responsibilities: [
      'Modality-aware chunk sizing preserving table atomicity',
      'Switch between ChromaDB and FAISS with one .env key',
      'Maintain indexed_manifest.json for document inventory',
    ],
    x: 590,
    y: 165,
  },
  {
    id: 'orchestrator',
    title: 'Synthesis Orchestrator',
    role: 'Grounded Q&A + Citations',
    stage: 'Synthesis',
    primaryFile: 'agents/orchestrator.py',
    defaultColabModel: 'qwen2.5:7b',
    defaultLocalModel: 'qwen2.5:32b',
    inputContract: 'Question + Top-K hits',
    outputContract: 'Cited answer + excerpts',
    description:
      'Runs the LangGraph query workflow, applies optional modality filtering (text, table, or vision), and enforces strict inline citations referencing the exact document name and page number.',
    responsibilities: [
      'Coordinate conditional ingestion edges (skip absent modalities)',
      'Inject numbered evidence blocks with source & page tags',
      'Return structured citation panel alongside synthesized answer',
    ],
    x: 845,
    y: 165,
  },
];

export const WALKTHROUGH_STEPS: WalkthroughStep[] = [
  {
    id: 'extract',
    stepNumber: '01',
    title: 'Page-by-Page Structural Extraction',
    stage: 'Ingestion',
    modulePath: 'ingestion/pdf_loader.py',
    summary:
      'When a user uploads a technical PDF, PyMuPDF extracts text, heading candidates, and figures/vector charts while pdfplumber extracts exact table grids.',
    inputLabel: 'Uploaded PDF Page',
    inputContent: `File: Thermal_Storage_Manual.pdf
Page: 42 of 318
Detected headings: ["4.3 Phase-Change Cycle Efficiency"]
Detected elements:
  - Body text: 1,420 characters
  - Structural table: 1 (4 columns x 5 rows, continued_from: p41_tbl1)
  - Vector drawings: 68 primitives (rendered at 150 DPI -> p42_vector_chart)`,
    outputLabel: 'DocumentPageBundle Schema',
    outputFormat: 'json',
    outputContent: `{
  "source": "Thermal_Storage_Manual.pdf",
  "page": 42,
  "headings": ["4.3 Phase-Change Cycle Efficiency"],
  "tables": [
    { "table_id": "p42_tbl1", "rows": 5, "cols": 4, "continued_from": "p41_tbl1" }
  ],
  "images": [
    { "image_id": "p42_vector_chart", "kind": "rendered_page_diagram" }
  ]
}`,
  },
  {
    id: 'agents',
    stepNumber: '02',
    title: 'Conditional LangGraph Agent Execution',
    stage: 'Processing',
    modulePath: 'agents/orchestrator.py',
    summary:
      'The ingestion graph routes the page sequentially through Text, Table, and Vision nodes (skipping VLM or Table LLM calls automatically on prose-only pages to save GPU time on Colab T4).',
    inputLabel: 'Normalized Artifacts',
    inputContent: `text_agent   -> prose cleaned + breadcrumb header attached
table_agent  -> header row re-attached from p41_tbl1 + Markdown/facts generated
vision_agent -> p42_vector_chart sent to qwen2.5vl:3b as 1280px JPEG base64`,
    outputLabel: 'Table & Vision Artifact Output',
    outputFormat: 'markdown',
    outputContent: `Table (p42_tbl1, Thermal_Storage_Manual.pdf, p. 42):
Continued from p41_tbl1.
| Configuration | Inlet C | Outlet C | Round-Trip Eff. |
| --- | --- | --- | --- |
| Salt-Hydrate B | 78.0 | 71.2 | 84.6% |
| Paraffin RT-65 | 72.5 | 64.9 | 79.1% |

Row facts: Salt-Hydrate B achieves 84.6% round-trip efficiency at 78.0 C inlet.

Figure Summary (p42_vector_chart, Thermal_Storage_Manual.pdf, p. 42):
Line chart plotting Discharge Cycles (x-axis: 0 to 5000) vs Capacity Retention (%).
Salt-Hydrate B stays above 93% through 3,500 cycles before tapering to 89.4% at 5,000.`,
  },
  {
    id: 'index',
    stepNumber: '03',
    title: 'Modality-Aware Chunking & Vector Storage',
    stage: 'Indexing',
    modulePath: 'rag/vectorstore.py',
    summary:
      'Prose splits with overlap while tables and chart summaries stay intact so a query never retrieves half a row. Metadata stores exact document name, page, and modality.',
    inputLabel: 'Chunk Metadata Schema',
    inputContent: `{
  "artifact_id": "Thermal_Storage_Manual.pdf_p42_p42_tbl1",
  "source": "Thermal_Storage_Manual.pdf",
  "page": 42,
  "modality": "table",
  "section_hint": "4.3 Phase-Change Cycle Efficiency",
  "chunk_index": 0
}`,
    outputLabel: 'Storage Backend Persistence',
    outputFormat: 'text',
    outputContent: `ChromaDB mode (VECTOR_DB_BACKEND=chroma):
  ./storage/chroma_db/      -> SQLite + HNSW segments
  ./storage/chroma_db/indexed_manifest.json

FAISS mode (VECTOR_DB_BACKEND=faiss):
  ./storage/faiss_index/index.faiss
  ./storage/faiss_index/index.pkl
  ./storage/faiss_index/indexed_manifest.json`,
  },
  {
    id: 'synthesis',
    stepNumber: '04',
    title: 'Grounded Retrieval & Citation Synthesis',
    stage: 'Synthesis',
    modulePath: 'agents/orchestrator.py',
    summary:
      'When a question arrives, the orchestrator retrieves top-K chunks (optionally filtered to Text, Table, or Vision) and instructs the synthesis LLM to attach bracketed inline citations pointing to the exact source PDF and page.',
    inputLabel: 'User Query',
    inputContent: `Question: "Compare Salt-Hydrate B against Paraffin RT-65 across efficiency and long-term retention."
Evidence Filter: All Modalities
Top-K: 8`,
    outputLabel: 'Synthesized Grounded Answer',
    outputFormat: 'markdown',
    outputContent: `### Efficiency Comparison
Salt-Hydrate B delivers **84.6% round-trip efficiency** with an inlet temperature of 78.0 °C, outperforming Paraffin RT-65 at **79.1%** (72.5 °C inlet) [1] (Thermal_Storage_Manual.pdf, p. 42, table).

### Cycle Retention
According to the cycle retention curve, Salt-Hydrate B maintains **above 93% capacity through 3,500 discharge cycles**, tapering to **89.4% at 5,000 cycles** [2] (Thermal_Storage_Manual.pdf, p. 42, vision).

### Missing Evidence
The retrieved passages do not contain 5,000-cycle retention numbers for Paraffin RT-65.`,
  },
];
