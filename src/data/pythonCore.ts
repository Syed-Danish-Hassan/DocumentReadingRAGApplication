import type { CodeFile } from './types';

export const PYTHON_CORE_FILES: CodeFile[] = [
  {
    path: '.env.example',
    name: '.env.example',
    category: 'root',
    language: 'env',
    summary: 'Environment template with free Colab/Kaggle T4 defaults and local server scale-up comments.',
    content: `# ==============================================================================
# Hybrid Cloud-to-Local Multi-Agent RAG Configuration
# Copy to .env and adjust values when moving from Colab/Kaggle to a local server.
# Core Python modules never need to change.
# ==============================================================================

# Deployment mode label: cloud_colab | cloud_kaggle | local_server
APP_ENV=cloud_colab

# ------------------------------------------------------------------------------
# Inference Backend Switch: "ollama" | "openai"
# Use "openai" for vLLM, LM Studio, llama.cpp server, or OpenAI-compatible APIs.
# ------------------------------------------------------------------------------
LLM_BACKEND=ollama

# Ollama endpoint (local daemon or tunneled endpoint)
OLLAMA_BASE_URL=http://127.0.0.1:11434

# OpenAI-compatible endpoint (only used when LLM_BACKEND=openai)
OPENAI_BASE_URL=http://127.0.0.1:8000/v1
OPENAI_API_KEY=not-required-for-local

# ------------------------------------------------------------------------------
# Agent Models (Default: quantized sizes tuned for a free 16 GB T4 GPU)
# On a 24-48 GB local server, scale up to the commented models below.
# ------------------------------------------------------------------------------
# Vision & Chart Agent (multimodal VLM)
VISION_MODEL=qwen2.5vl:3b
# Local 24GB+: qwen2.5vl:7b  |  Local 48GB+: llama3.2-vision:11b

# Table Extraction & Normalization Agent
TABLE_MODEL=qwen2.5:3b
# Local 24GB+: qwen2.5:7b    |  Local 48GB+: qwen2.5:14b

# Text & Narrative Agent (fast body text processing)
TEXT_MODEL=llama3.2:3b
# Local 24GB+: qwen2.5:7b    |  Local 48GB+: llama3.1:8b

# Orchestrator / Synthesis Agent (final grounded Q&A with citations)
ORCHESTRATOR_MODEL=qwen2.5:7b
# Local 24GB+: qwen2.5:14b   |  Local 48GB+: qwen2.5:32b

# Shared generation settings
LLM_CONTEXT_WINDOW=8192
LLM_TEMPERATURE=0.1
LLM_REQUEST_TIMEOUT=180
LLM_MAX_RETRIES=2

# ------------------------------------------------------------------------------
# Embeddings: "huggingface" (in-memory) | "ollama"
# BAAI/bge-small-en-v1.5 runs fast on CPU or T4 GPU with ~0.5 GB footprint.
# ------------------------------------------------------------------------------
EMBEDDING_BACKEND=huggingface
EMBEDDING_MODEL=BAAI/bge-small-en-v1.5
# Ollama alternative:
# EMBEDDING_BACKEND=ollama
# EMBEDDING_MODEL=nomic-embed-text

# ------------------------------------------------------------------------------
# Vector Database: "chroma" | "faiss"
# ------------------------------------------------------------------------------
VECTOR_DB_BACKEND=chroma
CHROMA_PERSIST_DIR=./storage/chroma_db
CHROMA_COLLECTION=hybrid_rag_docs
FAISS_INDEX_DIR=./storage/faiss_index
UPLOAD_DIR=./storage/uploads

# ------------------------------------------------------------------------------
# Document Parsing & Chunking
# ------------------------------------------------------------------------------
CHUNK_SIZE=900
CHUNK_OVERLAP=160
TOP_K_RESULTS=8
MAX_PAGES_PER_FILE=500
VISION_MAX_IMAGE_DIM=1280
MIN_IMAGE_AREA_PX=14000
RENDER_VECTOR_CHART_PAGES=true
ENABLE_CONTEXTUAL_HEADERS=false

# ------------------------------------------------------------------------------
# Gradio Web Interface
# Set GRADIO_SHARE=true on Colab/Kaggle to get a temporary public HTTPS URL.
# Set GRADIO_SHARE=false on private local servers.
# ------------------------------------------------------------------------------
GRADIO_SHARE=true
GRADIO_SERVER_NAME=0.0.0.0
GRADIO_SERVER_PORT=7860
`,
  },
  {
    path: 'requirements.txt',
    name: 'requirements.txt',
    category: 'root',
    language: 'text',
    summary: 'Pinned minimum compatible Python dependencies for LangGraph, PDF parsers, vector stores, and Gradio.',
    content: `# Orchestration & LLM Abstractions
langgraph>=0.2.50
langchain-core>=0.3.20
langchain-ollama>=0.2.1
langchain-openai>=0.2.10
langchain-community>=0.3.10
langchain-huggingface>=0.1.2
langchain-text-splitters>=0.3.2

# Multimodal PDF Parsing
pymupdf>=1.24.10
pdfplumber>=0.11.4
pillow>=10.4.0

# Embeddings & Vector Databases
sentence-transformers>=3.3.0
chromadb>=0.5.20
faiss-cpu>=1.9.0

# Config, Resilience & Web UI
pydantic>=2.9.0
pydantic-settings>=2.6.0
python-dotenv>=1.0.1
httpx>=0.27.2
tenacity>=9.0.0
gradio>=5.6.0
`,
  },
  {
    path: 'config.py',
    name: 'config.py',
    category: 'root',
    language: 'python',
    summary: 'Typed Pydantic settings layer reading all model endpoints, storage paths, and runtime flags from .env.',
    content: `"""Environment-agnostic runtime configuration loaded from .env."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Centralized settings enabling cloud-to-local migration via .env only."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # Deployment environment label
    app_env: Literal["cloud_colab", "cloud_kaggle", "local_server"] = "cloud_colab"

    # Inference layer
    llm_backend: Literal["ollama", "openai"] = "ollama"
    ollama_base_url: str = "http://127.0.0.1:11434"
    openai_base_url: str = "http://127.0.0.1:8000/v1"
    openai_api_key: str = "not-required-for-local"

    # Per-agent models (quantized T4 defaults)
    vision_model: str = "qwen2.5vl:3b"
    table_model: str = "qwen2.5:3b"
    text_model: str = "llama3.2:3b"
    orchestrator_model: str = "qwen2.5:7b"

    llm_context_window: int = Field(default=8192, ge=2048, le=131072)
    llm_temperature: float = Field(default=0.1, ge=0.0, le=1.0)
    llm_request_timeout: int = Field(default=180, ge=15, le=600)
    llm_max_retries: int = Field(default=2, ge=0, le=6)

    # Embeddings
    embedding_backend: Literal["huggingface", "ollama"] = "huggingface"
    embedding_model: str = "BAAI/bge-small-en-v1.5"

    # Vector DB
    vector_db_backend: Literal["chroma", "faiss"] = "chroma"
    chroma_persist_dir: Path = Path("./storage/chroma_db")
    chroma_collection: str = "hybrid_rag_docs"
    faiss_index_dir: Path = Path("./storage/faiss_index")
    upload_dir: Path = Path("./storage/uploads")

    # Parsing & chunking
    chunk_size: int = Field(default=900, ge=250, le=4000)
    chunk_overlap: int = Field(default=160, ge=0, le=800)
    top_k_results: int = Field(default=8, ge=1, le=30)
    max_pages_per_file: int = Field(default=500, ge=1, le=3000)
    vision_max_image_dim: int = Field(default=1280, ge=512, le=2048)
    min_image_area_px: int = Field(default=14000, ge=1000)
    render_vector_chart_pages: bool = True
    enable_contextual_headers: bool = False

    # Web UI
    gradio_share: bool = True
    gradio_server_name: str = "0.0.0.0"
    gradio_server_port: int = Field(default=7860, ge=1024, le=65535)

    def ensure_directories(self) -> None:
        """Create local storage directories lazily on startup."""
        self.chroma_persist_dir.mkdir(parents=True, exist_ok=True)
        self.faiss_index_dir.mkdir(parents=True, exist_ok=True)
        self.upload_dir.mkdir(parents=True, exist_ok=True)


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return a cached Settings instance and ensure storage paths exist."""
    settings = Settings()
    settings.ensure_directories()
    return settings
`,
  },
  {
    path: 'app.py',
    name: 'app.py',
    category: 'root',
    language: 'python',
    summary: 'Gradio web application supporting multi-PDF ingestion, index stats, and grounded Q&A with exact citations.',
    content: String.raw`"""Gradio Web Interface for Hybrid Cloud-to-Local Multi-Agent RAG."""

from __future__ import annotations

import shutil
from pathlib import Path
from typing import List, Tuple

import gradio as gr

from agents.orchestrator import MultiAgentRAGOrchestrator
from config import get_settings
from llm.provider import check_backend_health


settings = get_settings()
orchestrator = MultiAgentRAGOrchestrator(settings)


def _format_stats_markdown() -> str:
    stats = orchestrator.vectorstore.get_stats()
    docs = stats.get("documents", [])
    doc_lines = "\n".join(f"- **{name}**" for name in docs) if docs else "_No documents indexed yet._"
    health = check_backend_health(settings)
    return (
        f"### Runtime Configuration\n"
        f"- **Environment:** {settings.app_env}\n"
        f"- **LLM Backend:** {settings.llm_backend} — {health}\n"
        f"- **Vector Store:** {settings.vector_db_backend} ({stats['total_chunks']} chunks indexed)\n"
        f"- **Embeddings:** {settings.embedding_backend} ({settings.embedding_model})\n"
        f"- **Models:** Vision {settings.vision_model} · Table {settings.table_model} · "
        f"Text {settings.text_model} · Orchestrator {settings.orchestrator_model}\n\n"
        f"### Indexed Documents\n{doc_lines}"
    )


def ingest_pdfs(
    files: List[str] | None,
    use_vision: bool,
    use_tables: bool,
    progress=gr.Progress(track_tqdm=False),
) -> Tuple[str, str]:
    """Copy uploaded PDFs into persistent upload_dir and run the LangGraph pipeline."""
    if not files:
        return "Please upload at least one PDF file.", _format_stats_markdown()

    saved_paths: List[Path] = []
    for raw_path in files:
        src = Path(raw_path)
        if src.suffix.lower() != ".pdf":
            continue
        dest = settings.upload_dir / src.name
        shutil.copy2(src, dest)
        saved_paths.append(dest)

    if not saved_paths:
        return "No valid PDF files were found in the upload selection.", _format_stats_markdown()

    summary_lines: List[str] = []
    total_files = len(saved_paths)
    for idx, pdf_path in enumerate(saved_paths, start=1):
        progress((idx - 1) / total_files, desc=f"Parsing {pdf_path.name}...")

        def _on_page(page_num: int, total_pages: int, filename: str = pdf_path.name) -> None:
            frac = ((idx - 1) + (page_num / max(total_pages, 1))) / total_files
            progress(frac, desc=f"{filename}: page {page_num}/{total_pages}")

        report = orchestrator.ingest_pdf(
            pdf_path=pdf_path,
            enable_vision=use_vision,
            enable_tables=use_tables,
            progress_callback=_on_page,
        )
        summary_lines.append(
            f"- **{report['document']}**: {report['pages']} pages · "
            f"{report['text_artifacts']} text sections · "
            f"{report['table_artifacts']} tables · "
            f"{report['vision_artifacts']} figures/charts · "
            f"{report['chunks_indexed']} chunks indexed"
        )

    progress(1.0, desc="Complete")
    return "### Ingestion Complete\n" + "\n".join(summary_lines), _format_stats_markdown()


def answer_question(
    question: str,
    modality_filter: str,
    top_k: int,
    history: List[dict],
) -> Tuple[List[dict], str, str]:
    """Run grounded retrieval + synthesis and append answer with inline citations."""
    clean_q = (question or "").strip()
    if not clean_q:
        return history, "", "Enter a question about your uploaded documents."

    modality = None if modality_filter == "All Modalities" else modality_filter.lower()
    result = orchestrator.ask(question=clean_q, top_k=int(top_k), modality_filter=modality)

    updated = list(history or [])
    updated.append({"role": "user", "content": clean_q})
    updated.append({"role": "assistant", "content": result["answer"]})

    citation_rows = []
    for c in result["citations"]:
        snippet = c["excerpt"].replace("\n", " ")[:220]
        citation_rows.append(
            f"**[{c['id']}] {c['source']} — p. {c['page']}** ({c['modality']}, score {c['score']:.3f})\n"
            f"> {snippet}..."
        )
    citations_md = "\n\n".join(citation_rows) if citation_rows else "_No matching citations found._"
    return updated, "", citations_md


def clear_index() -> Tuple[str, str]:
    orchestrator.vectorstore.reset()
    return "Cleared all vectors from the local knowledge base.", _format_stats_markdown()


def build_ui() -> gr.Blocks:
    with gr.Blocks(title="Hybrid Cloud-to-Local Multi-Agent RAG", theme=gr.themes.Soft()) as demo:
        gr.Markdown(
            "# Hybrid Multi-Agent RAG\n"
            "Upload large technical PDFs, parse text, tables, and charts with specialized open-source agents, "
            "and query with exact document and page citations."
        )

        with gr.Tabs():
            with gr.Tab("Ask Documents"):
                with gr.Row():
                    with gr.Column(scale=3):
                        chatbot = gr.Chatbot(label="Grounded Q&A", type="messages", height=480)
                        with gr.Row():
                            question_box = gr.Textbox(
                                placeholder="Ask a cross-document question referencing tables, diagrams, or body text...",
                                show_label=False,
                                scale=5,
                            )
                            ask_btn = gr.Button("Ask", variant="primary", scale=1)
                        with gr.Row():
                            modality_select = gr.Radio(
                                choices=["All Modalities", "Text", "Table", "Vision"],
                                value="All Modalities",
                                label="Evidence Filter",
                            )
                            topk_slider = gr.Slider(
                                minimum=3,
                                maximum=20,
                                value=settings.top_k_results,
                                step=1,
                                label="Retrieved Chunks (Top-K)",
                            )
                    with gr.Column(scale=2):
                        gr.Markdown("### Source Citations")
                        citations_panel = gr.Markdown("_Citations will appear here after asking a question._")

                ask_btn.click(
                    fn=answer_question,
                    inputs=[question_box, modality_select, topk_slider, chatbot],
                    outputs=[chatbot, question_box, citations_panel],
                )
                question_box.submit(
                    fn=answer_question,
                    inputs=[question_box, modality_select, topk_slider, chatbot],
                    outputs=[chatbot, question_box, citations_panel],
                )

            with gr.Tab("Ingest PDFs"):
                pdf_input = gr.File(
                    label="Upload One or More PDF Files",
                    file_count="multiple",
                    file_types=[".pdf"],
                )
                with gr.Row():
                    vision_toggle = gr.Checkbox(value=True, label="Enable Vision & Chart Agent")
                    table_toggle = gr.Checkbox(value=True, label="Enable Table Extraction Agent")
                ingest_btn = gr.Button("Ingest Documents", variant="primary")
                ingest_output = gr.Markdown("_Ready for PDF upload._")

                stats_md = gr.Markdown(_format_stats_markdown())
                with gr.Row():
                    refresh_btn = gr.Button("Refresh Index Summary")
                    reset_btn = gr.Button("Reset Local Index", variant="stop")

                ingest_btn.click(
                    fn=ingest_pdfs,
                    inputs=[pdf_input, vision_toggle, table_toggle],
                    outputs=[ingest_output, stats_md],
                )
                refresh_btn.click(fn=_format_stats_markdown, outputs=stats_md)
                reset_btn.click(fn=clear_index, outputs=[ingest_output, stats_md])

    return demo


if __name__ == "__main__":
    ui = build_ui()
    ui.queue(max_size=16).launch(
        server_name=settings.gradio_server_name,
        server_port=settings.gradio_server_port,
        share=settings.gradio_share,
    )
`,
  },
  {
    path: 'notebooks/colab_quickstart.py',
    name: 'colab_quickstart.py',
    category: 'deploy',
    language: 'python',
    summary: 'Copy-pasteable notebook cells for launching Ollama, pulling quantized models, and starting Gradio on Colab or Kaggle.',
    content: `# ==============================================================================
# Cell 1: Check GPU VRAM (Expect Tesla T4 15.8 GB on Colab / 2x T4 on Kaggle)
# ==============================================================================
# !nvidia-smi --query-gpu=name,memory.total --format=csv,noheader


# ==============================================================================
# Cell 2: Install Ollama & Start Background Server
# ==============================================================================
# !curl -fsSL https://ollama.com/install.sh | sh
import subprocess, time, httpx

ollama_proc = subprocess.Popen(
    ["ollama", "serve"],
    stdout=open("/tmp/ollama.log", "w"),
    stderr=subprocess.STDOUT,
)

for _ in range(30):
    try:
        if httpx.get("http://127.0.0.1:11434/api/tags", timeout=2).status_code == 200:
            print("Ollama server is ready.")
            break
    except Exception:
        time.sleep(1)


# ==============================================================================
# Cell 3: Pull Lightweight Quantized Models (Fits Comfortably on a T4 16 GB)
# ==============================================================================
# !ollama pull qwen2.5vl:3b
# !ollama pull qwen2.5:3b
# !ollama pull llama3.2:3b
# !ollama pull qwen2.5:7b


# ==============================================================================
# Cell 4: Install Python Dependencies
# ==============================================================================
# !pip install -q -r requirements.txt


# ==============================================================================
# Cell 5: Create .env (Optionally point CHROMA_PERSIST_DIR to Google Drive)
# ==============================================================================
from pathlib import Path

env_text = """
APP_ENV=cloud_colab
LLM_BACKEND=ollama
OLLAMA_BASE_URL=http://127.0.0.1:11434
VISION_MODEL=qwen2.5vl:3b
TABLE_MODEL=qwen2.5:3b
TEXT_MODEL=llama3.2:3b
ORCHESTRATOR_MODEL=qwen2.5:7b
EMBEDDING_BACKEND=huggingface
EMBEDDING_MODEL=BAAI/bge-small-en-v1.5
VECTOR_DB_BACKEND=chroma
CHROMA_PERSIST_DIR=./storage/chroma_db
UPLOAD_DIR=./storage/uploads
GRADIO_SHARE=true
""".strip()

Path(".env").write_text(env_text, encoding="utf-8")
print("Wrote .env configuration.")


# ==============================================================================
# Cell 6: Launch Gradio App (Prints Public https://*.gradio.live Share URL)
# ==============================================================================
# !python app.py


# ==============================================================================
# Optional Fallback Tunnel (If Gradio share links are blocked on your network)
# ==============================================================================
# !wget -q https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -O /usr/local/bin/cloudflared
# !chmod +x /usr/local/bin/cloudflared
# !cloudflared tunnel --url http://127.0.0.1:7860
`,
  },
  {
    path: 'Dockerfile',
    name: 'Dockerfile',
    category: 'deploy',
    language: 'dockerfile',
    summary: 'Container image for deploying the exact same codebase onto a private local GPU server.',
    content: `FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \\
    PYTHONUNBUFFERED=1 \\
    PIP_NO_CACHE_DIR=1

WORKDIR /app

# System libs required for PyMuPDF / pdfplumber rendering and FAISS
RUN apt-get update && apt-get install -y --no-install-recommends \\
    build-essential \\
    libglib2.0-0 \\
    libgl1 \\
    libgomp1 \\
    curl \\
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --upgrade pip && pip install -r requirements.txt

COPY . .

RUN mkdir -p /app/storage/chroma_db /app/storage/faiss_index /app/storage/uploads

EXPOSE 7860

CMD ["python", "app.py"]
`,
  },
  {
    path: 'docker-compose.yml',
    name: 'docker-compose.yml',
    category: 'deploy',
    language: 'yaml',
    summary: 'Local server Compose stack pairing Ollama (GPU passthrough) with persistent vector storage volumes.',
    content: `services:
  ollama:
    image: ollama/ollama:latest
    container_name: hybrid-rag-ollama
    restart: unless-stopped
    ports:
      - "11434:11434"
    volumes:
      - ollama_models:/root/.ollama
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: all
              capabilities: [gpu]

  hybrid-rag:
    build: .
    container_name: hybrid-rag-app
    restart: unless-stopped
    depends_on:
      - ollama
    env_file:
      - .env
    environment:
      - APP_ENV=local_server
      - OLLAMA_BASE_URL=http://ollama:11434
      - GRADIO_SHARE=false
      - CHROMA_PERSIST_DIR=/app/storage/chroma_db
      - FAISS_INDEX_DIR=/app/storage/faiss_index
      - UPLOAD_DIR=/app/storage/uploads
    ports:
      - "7860:7860"
    volumes:
      - ./storage:/app/storage
      - hf_cache:/root/.cache/huggingface

volumes:
  ollama_models:
  hf_cache:
`,
  },
  {
    path: 'README.md',
    name: 'README.md',
    category: 'root',
    language: 'markdown',
    summary: 'Quickstart guide covering architecture, free cloud GPU testing, and zero-code local server migration.',
    content: `# Hybrid Cloud-to-Local Multi-Agent RAG

A portable, open-source multi-agent Retrieval-Augmented Generation (RAG) web application for ingesting large, complex PDFs (books, specifications, technical manuals) with exact document and page citations.

## Architecture

- **Vision & Chart Agent** (\`agents/vision_agent.py\`): Multimodal VLM (\`qwen2.5vl\` / \`llama3.2-vision\`) interpreting embedded figures, diagrams, and rendered vector chart pages.
- **Table Extraction Agent** (\`agents/table_agent.py\`): Pairs \`pdfplumber\` grid extraction with a reasoning LLM (\`qwen2.5\` / \`llama3.2\`) to keep row/column semantics and stitch multi-page tables.
- **Text & Narrative Agent** (\`agents/text_agent.py\`): Fast LLM paired with \`PyMuPDF\` (\`fitz\`) to normalize headings, paragraphs, and optional contextual section summaries.
- **Orchestrator / Synthesis Agent** (\`agents/orchestrator.py\`): LangGraph state machine routing each page selectively to needed agents, storing multimodal chunks in ChromaDB or FAISS, and synthesizing answers with \`[Document, p. X]\` citations.

## Free Cloud Testing (Colab / Kaggle)

1. Enable a GPU runtime (**T4 16 GB** on Colab, **T4 x2** on Kaggle).
2. Upload or clone this directory.
3. Run the cells in \`notebooks/colab_quickstart.py\` to start Ollama, pull the quantized defaults, install \`requirements.txt\`, and write \`.env\`.
4. Launch \`python app.py\` and open the printed \`https://*.gradio.live\` URL.

## Local Server Migration (Zero Code Changes)

1. Copy the repository and your persistent \`./storage\` folder to your local machine.
2. Copy \`.env.example\` to \`.env\`, set \`APP_ENV=local_server\`, \`GRADIO_SHARE=false\`, and upgrade model tags (e.g., \`qwen2.5vl:7b\`, \`qwen2.5:14b\`, or \`LLM_BACKEND=openai\` pointing at vLLM).
3. Run \`docker compose up --build -d\` or \`python app.py\`.
`,
  },
];
