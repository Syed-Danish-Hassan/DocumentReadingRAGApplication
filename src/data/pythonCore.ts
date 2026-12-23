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
# Streamlit Web Interface
# On Colab/Kaggle, expose STREAMLIT_SERVER_PORT with cloudflared or localtunnel.
# Set STREAMLIT_ENABLE_TUNNEL=false on private local servers.
# ------------------------------------------------------------------------------
STREAMLIT_ENABLE_TUNNEL=true
STREAMLIT_SERVER_ADDRESS=0.0.0.0
STREAMLIT_SERVER_PORT=8501
`,
  },
  {
    path: 'requirements.txt',
    name: 'requirements.txt',
    category: 'root',
    language: 'text',
    summary: 'Pinned minimum compatible Python dependencies for LangGraph, PDF parsers, vector stores, and Streamlit.',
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
streamlit>=1.40.0
`,
  },
  {
    path: 'config.py',
    name: 'config.py',
    category: 'root',
    language: 'python',
    summary: 'Typed Pydantic settings layer reading all model endpoints, storage paths, and Streamlit runtime flags from .env.',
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

    # Streamlit Web UI
    streamlit_enable_tunnel: bool = True
    streamlit_server_address: str = "0.0.0.0"
    streamlit_server_port: int = Field(default=8501, ge=1024, le=65535)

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
    summary: 'Streamlit web application supporting multi-PDF upload, ingestion progress, index management, and grounded Q&A with exact citations.',
    content: String.raw`"""Streamlit Web Interface for Hybrid Cloud-to-Local Multi-Agent RAG."""

from __future__ import annotations

from pathlib import Path
from typing import List

import streamlit as st

from agents.orchestrator import MultiAgentRAGOrchestrator
from config import get_settings
from llm.provider import check_backend_health


st.set_page_config(
    page_title="Hybrid Cloud-to-Local Multi-Agent RAG",
    layout="wide",
    initial_sidebar_state="expanded",
)


@st.cache_resource(show_spinner="Initializing multi-agent RAG pipeline...")
def load_orchestrator() -> tuple[MultiAgentRAGOrchestrator, object]:
    settings = get_settings()
    return MultiAgentRAGOrchestrator(settings), settings


orchestrator, settings = load_orchestrator()

if "messages" not in st.session_state:
    st.session_state.messages = []
if "last_citations" not in st.session_state:
    st.session_state.last_citations = []


def _save_uploaded_pdfs(uploaded_files) -> List[Path]:
    saved_paths: List[Path] = []
    for uploaded in uploaded_files:
        if not uploaded.name.lower().endswith(".pdf"):
            continue
        dest = settings.upload_dir / Path(uploaded.name).name
        dest.write_bytes(uploaded.getvalue())
        saved_paths.append(dest)
    return saved_paths


with st.sidebar:
    st.header("Hybrid Multi-Agent RAG")
    stats = orchestrator.vectorstore.get_stats()
    health = check_backend_health(settings)

    st.markdown(f"**Environment:** {settings.app_env}")
    st.markdown(f"**LLM Backend:** {settings.llm_backend}")
    st.caption(health)
    st.markdown(
        f"**Vector Store:** {settings.vector_db_backend}  \n"
        f"**Indexed Chunks:** {stats['total_chunks']}  \n"
        f"**Embeddings:** {settings.embedding_model}"
    )

    with st.expander("Active Agent Models", expanded=False):
        st.text(
            f"Vision:       {settings.vision_model}\n"
            f"Table:        {settings.table_model}\n"
            f"Text:         {settings.text_model}\n"
            f"Orchestrator: {settings.orchestrator_model}"
        )

    st.divider()
    st.subheader("Retrieval Controls")
    modality_choice = st.radio(
        "Evidence Filter",
        options=["All Modalities", "Text", "Table", "Vision"],
        index=0,
    )
    top_k = st.slider(
        "Retrieved Chunks (Top-K)",
        min_value=3,
        max_value=20,
        value=int(settings.top_k_results),
        step=1,
    )

    st.divider()
    st.subheader("Indexed Documents")
    indexed_docs = stats.get("documents", [])
    if indexed_docs:
        for name in indexed_docs:
            st.markdown(f"- {name}")
    else:
        st.caption("No documents indexed yet.")

    if st.button("Clear Local Index", use_container_width=True):
        orchestrator.vectorstore.reset()
        st.session_state.messages = []
        st.session_state.last_citations = []
        st.rerun()


tab_qa, tab_ingest = st.tabs(["Ask Documents", "Ingest PDFs"])

with tab_qa:
    st.title("Grounded Document Q&A")
    st.caption(
        "Answers are synthesized strictly from retrieved text, table, and chart evidence "
        "with exact document name and page citations."
    )

    col_chat, col_citations = st.columns([3, 2], gap="large")

    with col_chat:
        chat_container = st.container(height=520)
        with chat_container:
            if not st.session_state.messages:
                st.info(
                    "Upload PDFs in the **Ingest PDFs** tab, then ask cross-document questions "
                    "referencing narrative text, multi-page tables, or figures."
                )
            for msg in st.session_state.messages:
                with st.chat_message(msg["role"]):
                    st.markdown(msg["content"])

        user_prompt = st.chat_input(
            "Ask a question referencing body text, tables, or charts..."
        )
        if user_prompt:
            st.session_state.messages.append({"role": "user", "content": user_prompt})
            modality = None if modality_choice == "All Modalities" else modality_choice.lower()

            with st.spinner("Retrieving multimodal evidence and synthesizing answer..."):
                result = orchestrator.ask(
                    question=user_prompt,
                    top_k=int(top_k),
                    modality_filter=modality,
                )

            st.session_state.messages.append(
                {"role": "assistant", "content": result["answer"]}
            )
            st.session_state.last_citations = result["citations"]
            st.rerun()

    with col_citations:
        st.subheader("Source Citations")
        citations = st.session_state.last_citations
        if not citations:
            st.caption("Citations from the latest answer will appear here.")
        else:
            for item in citations:
                header = (
                    f"[{item['id']}] {item['source']} — p. {item['page']} "
                    f"({item['modality']}, score {item['score']:.3f})"
                )
                with st.expander(header, expanded=item["id"] <= 3):
                    st.markdown(item["excerpt"][:1200])

with tab_ingest:
    st.title("Multi-Document PDF Ingestion")
    st.caption(
        "Upload large technical manuals or full-length books. PyMuPDF and pdfplumber parse "
        "each page selectively through the Vision, Table, and Text agents."
    )

    uploaded_files = st.file_uploader(
        "Select one or more PDF files",
        type=["pdf"],
        accept_multiple_files=True,
    )

    col_opt1, col_opt2 = st.columns(2)
    with col_opt1:
        enable_vision = st.checkbox("Enable Vision & Chart Agent", value=True)
    with col_opt2:
        enable_tables = st.checkbox("Enable Table Extraction Agent", value=True)

    if st.button("Ingest Documents", type="primary", disabled=not uploaded_files):
        saved_paths = _save_uploaded_pdfs(uploaded_files)
        if not saved_paths:
            st.warning("No valid PDF files were detected.")
        else:
            progress_bar = st.progress(0.0, text="Starting ingestion...")
            reports = []
            total_files = len(saved_paths)

            for idx, pdf_path in enumerate(saved_paths, start=1):
                def _on_page(page_num: int, total_pages: int, file_idx: int = idx, name: str = pdf_path.name) -> None:
                    frac = ((file_idx - 1) + (page_num / max(total_pages, 1))) / total_files
                    progress_bar.progress(
                        min(frac, 1.0),
                        text=f"Processing {name}: page {page_num}/{total_pages}",
                    )

                report = orchestrator.ingest_pdf(
                    pdf_path=pdf_path,
                    enable_vision=enable_vision,
                    enable_tables=enable_tables,
                    progress_callback=_on_page,
                )
                reports.append(report)

            progress_bar.progress(1.0, text="Ingestion complete.")
            st.success(f"Indexed {len(reports)} document(s) into {settings.vector_db_backend}.")
            for rep in reports:
                st.markdown(
                    f"- **{rep['document']}**: {rep['pages']} pages · "
                    f"{rep['text_artifacts']} text sections · "
                    f"{rep['table_artifacts']} tables · "
                    f"{rep['vision_artifacts']} figures/charts · "
                    f"{rep['chunks_indexed']} chunks indexed"
                )
`,
  },
  {
    path: 'notebooks/colab_quickstart.py',
    name: 'colab_quickstart.py',
    category: 'deploy',
    language: 'python',
    summary: 'Copy-pasteable notebook cells for launching Ollama, pulling quantized models, starting Streamlit, and opening a Cloudflare tunnel on Colab or Kaggle.',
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
STREAMLIT_ENABLE_TUNNEL=true
STREAMLIT_SERVER_ADDRESS=0.0.0.0
STREAMLIT_SERVER_PORT=8501
""".strip()

Path(".env").write_text(env_text, encoding="utf-8")
print("Wrote .env configuration.")


# ==============================================================================
# Cell 6: Launch Streamlit in Background on Port 8501
# ==============================================================================
streamlit_proc = subprocess.Popen(
    [
        "streamlit", "run", "app.py",
        "--server.address=0.0.0.0",
        "--server.port=8501",
        "--server.headless=true",
    ],
    stdout=open("/tmp/streamlit.log", "w"),
    stderr=subprocess.STDOUT,
)
time.sleep(3)
print("Streamlit running on http://127.0.0.1:8501")


# ==============================================================================
# Cell 7: Expose Public HTTPS URL with Cloudflare Tunnel (No Account Required)
# ==============================================================================
# !wget -q https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -O /usr/local/bin/cloudflared
# !chmod +x /usr/local/bin/cloudflared
# !cloudflared tunnel --url http://127.0.0.1:8501

# Alternative using localtunnel:
# !curl -s https://loca.lt/mytunnelpassword && echo ""
# !npx --yes localtunnel --port 8501
`,
  },
  {
    path: 'Dockerfile',
    name: 'Dockerfile',
    category: 'deploy',
    language: 'dockerfile',
    summary: 'Container image for deploying the exact same Streamlit codebase onto a private local GPU server.',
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

EXPOSE 8501

CMD ["streamlit", "run", "app.py", "--server.address=0.0.0.0", "--server.port=8501", "--server.headless=true"]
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
      - STREAMLIT_ENABLE_TUNNEL=false
      - STREAMLIT_SERVER_ADDRESS=0.0.0.0
      - STREAMLIT_SERVER_PORT=8501
      - CHROMA_PERSIST_DIR=/app/storage/chroma_db
      - FAISS_INDEX_DIR=/app/storage/faiss_index
      - UPLOAD_DIR=/app/storage/uploads
    ports:
      - "8501:8501"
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
    summary: 'Quickstart guide covering architecture, Streamlit web UI, free cloud GPU testing, and zero-code local server migration.',
    content: `# Hybrid Cloud-to-Local Multi-Agent RAG

A portable, open-source multi-agent Retrieval-Augmented Generation (RAG) web application built with **Streamlit** for ingesting large, complex PDFs (books, specifications, technical manuals) with exact document and page citations.

## Architecture

- **Vision & Chart Agent** (\`agents/vision_agent.py\`): Multimodal VLM (\`qwen2.5vl\` / \`llama3.2-vision\`) interpreting embedded figures, diagrams, and rendered vector chart pages.
- **Table Extraction Agent** (\`agents/table_agent.py\`): Pairs \`pdfplumber\` grid extraction with a reasoning LLM (\`qwen2.5\` / \`llama3.2\`) to keep row/column semantics and stitch multi-page tables.
- **Text & Narrative Agent** (\`agents/text_agent.py\`): Fast LLM paired with \`PyMuPDF\` (\`fitz\`) to normalize headings, paragraphs, and optional contextual section summaries.
- **Orchestrator / Synthesis Agent** (\`agents/orchestrator.py\`): LangGraph state machine routing each page selectively to needed agents, storing multimodal chunks in ChromaDB or FAISS, and synthesizing answers with \`[Document, p. X]\` citations.

## Free Cloud Testing (Colab / Kaggle)

1. Enable a GPU runtime (**T4 16 GB** on Colab, **T4 x2** on Kaggle).
2. Upload or clone this directory.
3. Run the cells in \`notebooks/colab_quickstart.py\` to start Ollama, pull quantized defaults, install \`requirements.txt\`, write \`.env\`, and launch Streamlit on port \`8501\`.
4. Run \`cloudflared tunnel --url http://127.0.0.1:8501\` to open the live public HTTPS URL.

## Local Server Migration (Zero Code Changes)

1. Copy the repository and your persistent \`./storage\` folder to your local machine.
2. Copy \`.env.example\` to \`.env\`, set \`APP_ENV=local_server\`, \`STREAMLIT_ENABLE_TUNNEL=false\`, and upgrade model tags (e.g., \`qwen2.5vl:7b\`, \`qwen2.5:14b\`, or \`LLM_BACKEND=openai\` pointing at vLLM).
3. Run \`docker compose up --build -d\` or \`streamlit run app.py\`.
`,
  },
];
