import type { CodeFile } from './types';

export const PYTHON_RAG_FILES: CodeFile[] = [
  {
    path: 'rag/__init__.py',
    name: '__init__.py',
    category: 'rag',
    language: 'python',
    summary: 'Package marker for chunking, open-source embeddings, and portable vector storage.',
    content: `from rag.chunker import build_chunks
from rag.embeddings import get_embeddings
from rag.vectorstore import HybridVectorStore

__all__ = ["build_chunks", "get_embeddings", "HybridVectorStore"]
`,
  },
  {
    path: 'rag/chunker.py',
    name: 'chunker.py',
    category: 'rag',
    language: 'python',
    summary: 'Modality-aware chunker preserving atomic tables and figure summaries while splitting long prose cleanly.',
    content: `"""Modality-aware chunking preserving table/chart atomicity and citation metadata."""

from __future__ import annotations

from typing import List

from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter

from agents.state import ExtractedArtifact


def build_chunks(
    artifacts: List[ExtractedArtifact],
    chunk_size: int = 900,
    chunk_overlap: int = 160,
) -> List[Document]:
    """Split prose artifacts with overlap while keeping concise tables/charts intact."""
    prose_splitter = RecursiveCharacterTextSplitter(
        chunk_size=chunk_size,
        chunk_overlap=chunk_overlap,
        separators=["\\n\\n", "\\n", ". ", " ", ""],
    )
    table_splitter = RecursiveCharacterTextSplitter(
        chunk_size=max(chunk_size * 2, 1800),
        chunk_overlap=0,
        separators=["\\n\\n", "\\n"],
    )

    documents: List[Document] = []
    for artifact in artifacts:
        base_metadata = {
            "artifact_id": artifact.artifact_id,
            "source": artifact.source,
            "page": int(artifact.page),
            "modality": artifact.modality,
            "section_hint": artifact.section_hint,
        }

        if artifact.modality == "vision":
            documents.append(Document(page_content=artifact.content, metadata=base_metadata))
            continue

        if artifact.modality == "table":
            parts = table_splitter.split_text(artifact.content)
            for idx, part in enumerate(parts):
                meta = dict(base_metadata, chunk_index=idx)
                documents.append(Document(page_content=part, metadata=meta))
            continue

        parts = prose_splitter.split_text(artifact.content)
        for idx, part in enumerate(parts):
            meta = dict(base_metadata, chunk_index=idx)
            documents.append(Document(page_content=part, metadata=meta))

    return documents
`,
  },
  {
    path: 'rag/embeddings.py',
    name: 'embeddings.py',
    category: 'rag',
    language: 'python',
    summary: 'Portable embedding factory switching between HuggingFace BGE (local in-memory) and Ollama nomic-embed-text.',
    content: `"""Open-source embedding provider switchable via EMBEDDING_BACKEND in .env."""

from __future__ import annotations

from langchain_core.embeddings import Embeddings
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_ollama import OllamaEmbeddings

from config import Settings


def _detect_device() -> str:
    try:
        import torch

        if torch.cuda.is_available():
            return "cuda"
        if hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
            return "mps"
    except Exception:
        pass
    return "cpu"


def get_embeddings(settings: Settings) -> Embeddings:
    """Instantiate local HuggingFace or Ollama embeddings from environment config."""
    if settings.embedding_backend == "ollama":
        return OllamaEmbeddings(
            model=settings.embedding_model,
            base_url=settings.ollama_base_url,
        )

    device = _detect_device()
    return HuggingFaceEmbeddings(
        model_name=settings.embedding_model,
        model_kwargs={"device": device},
        encode_kwargs={"normalize_embeddings": True},
    )
`,
  },
  {
    path: 'rag/vectorstore.py',
    name: 'vectorstore.py',
    category: 'rag',
    language: 'python',
    summary: 'Unified persistent vector store abstraction switching seamlessly between ChromaDB and FAISS.',
    content: `"""Unified persistent vector database layer supporting ChromaDB and FAISS."""

from __future__ import annotations

import json
import shutil
from pathlib import Path
from typing import List, Optional

from langchain_community.vectorstores import Chroma, FAISS
from langchain_core.documents import Document

from config import Settings
from rag.embeddings import get_embeddings


class HybridVectorStore:
    """Drop-in vector store abstraction toggled via VECTOR_DB_BACKEND in .env."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.embeddings = get_embeddings(settings)
        self.backend = settings.vector_db_backend
        self._store = self._load_or_init()

    def _manifest_path(self) -> Path:
        base = (
            self.settings.chroma_persist_dir
            if self.backend == "chroma"
            else self.settings.faiss_index_dir
        )
        return base / "indexed_manifest.json"

    def _read_manifest(self) -> List[str]:
        path = self._manifest_path()
        if not path.exists():
            return []
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            return []

    def _write_manifest(self, doc_names: List[str]) -> None:
        path = self._manifest_path()
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(sorted(set(doc_names)), indent=2), encoding="utf-8")

    def _load_or_init(self):
        if self.backend == "chroma":
            return Chroma(
                collection_name=self.settings.chroma_collection,
                embedding_function=self.embeddings,
                persist_directory=str(self.settings.chroma_persist_dir),
            )

        faiss_file = self.settings.faiss_index_dir / "index.faiss"
        if faiss_file.exists():
            return FAISS.load_local(
                folder_path=str(self.settings.faiss_index_dir),
                embeddings=self.embeddings,
                allow_dangerous_deserialization=True,
            )
        return None

    def add_documents(self, documents: List[Document]) -> int:
        if not documents:
            return 0

        if self.backend == "chroma":
            self._store.add_documents(documents)
        else:
            if self._store is None:
                self._store = FAISS.from_documents(documents, self.embeddings)
            else:
                self._store.add_documents(documents)
            self._store.save_local(str(self.settings.faiss_index_dir))

        existing = set(self._read_manifest())
        for doc in documents:
            src = doc.metadata.get("source")
            if src:
                existing.add(src)
        self._write_manifest(list(existing))
        return len(documents)

    def search(
        self,
        query: str,
        top_k: int = 8,
        modality_filter: Optional[str] = None,
    ) -> List[dict]:
        if self._store is None:
            return []

        if self.backend == "chroma":
            where = {"modality": modality_filter} if modality_filter else None
            results = self._store.similarity_search_with_score(query, k=top_k, filter=where)
            formatted = []
            for doc, dist in results:
                # Convert L2/cosine distance to intuitive similarity ordering
                score = 1.0 / (1.0 + float(dist))
                formatted.append({"text": doc.page_content, "metadata": doc.metadata, "score": score})
            return formatted

        # FAISS: oversample slightly when filtering by modality client-side
        fetch_k = top_k * 3 if modality_filter else top_k
        results = self._store.similarity_search_with_score(query, k=fetch_k)
        formatted = []
        for doc, dist in results:
            if modality_filter and doc.metadata.get("modality") != modality_filter:
                continue
            score = 1.0 / (1.0 + float(dist))
            formatted.append({"text": doc.page_content, "metadata": doc.metadata, "score": score})
            if len(formatted) >= top_k:
                break
        return formatted

    def get_stats(self) -> dict:
        docs = self._read_manifest()
        total_chunks = 0
        if self.backend == "chroma" and self._store is not None:
            try:
                total_chunks = self._store._collection.count()
            except Exception:
                total_chunks = 0
        elif self.backend == "faiss" and self._store is not None:
            total_chunks = int(self._store.index.ntotal)

        return {
            "backend": self.backend,
            "documents": docs,
            "total_chunks": total_chunks,
        }

    def reset(self) -> None:
        if self.backend == "chroma":
            shutil.rmtree(self.settings.chroma_persist_dir, ignore_errors=True)
            self.settings.chroma_persist_dir.mkdir(parents=True, exist_ok=True)
        else:
            shutil.rmtree(self.settings.faiss_index_dir, ignore_errors=True)
            self.settings.faiss_index_dir.mkdir(parents=True, exist_ok=True)
        self._store = self._load_or_init()
`,
  },
];
