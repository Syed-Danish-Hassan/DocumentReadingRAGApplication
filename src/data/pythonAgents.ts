import type { CodeFile } from './types';

export const PYTHON_AGENT_FILES: CodeFile[] = [
  {
    path: 'llm/__init__.py',
    name: '__init__.py',
    category: 'llm',
    language: 'python',
    summary: 'Package marker for the abstracted LLM inference layer.',
    content: `from llm.provider import LLMProvider, check_backend_health

__all__ = ["LLMProvider", "check_backend_health"]
`,
  },
  {
    path: 'llm/provider.py',
    name: 'provider.py',
    category: 'llm',
    language: 'python',
    summary: 'Unified inference wrapper supporting Ollama and OpenAI-compatible endpoints (vLLM, LM Studio, llama.cpp) for text and vision calls.',
    content: `"""Abstracted inference layer supporting Ollama and OpenAI-compatible APIs."""

from __future__ import annotations

import base64
from io import BytesIO
from typing import Optional

import httpx
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_ollama import ChatOllama
from langchain_openai import ChatOpenAI
from PIL import Image
from tenacity import retry, stop_after_attempt, wait_exponential

from config import Settings


def encode_image_base64(image: Image.Image, max_dim: int = 1280) -> str:
    """Resize large figures preserving aspect ratio and encode as JPEG base64."""
    img = image.convert("RGB")
    w, h = img.size
    if max(w, h) > max_dim:
        scale = max_dim / float(max(w, h))
        img = img.resize((int(w * scale), int(h * scale)), Image.Resampling.LANCZOS)
    buffer = BytesIO()
    img.save(buffer, format="JPEG", quality=88, optimize=True)
    return base64.b64encode(buffer.getvalue()).decode("utf-8")


def check_backend_health(settings: Settings) -> str:
    """Lightweight connectivity probe for the configured inference server."""
    try:
        if settings.llm_backend == "ollama":
            url = f"{settings.ollama_base_url.rstrip('/')}/api/tags"
            resp = httpx.get(url, timeout=3.0)
            if resp.status_code == 200:
                count = len(resp.json().get("models", []))
                return f"reachable at {settings.ollama_base_url} ({count} models pulled)"
            return f"HTTP {resp.status_code} from {settings.ollama_base_url}"

        url = f"{settings.openai_base_url.rstrip('/')}/models"
        headers = {"Authorization": f"Bearer {settings.openai_api_key}"}
        resp = httpx.get(url, headers=headers, timeout=3.0)
        if resp.status_code == 200:
            return f"reachable at {settings.openai_base_url}"
        return f"HTTP {resp.status_code} from {settings.openai_base_url}"
    except Exception as exc:
        return f"unreachable ({type(exc).__name__})"


class LLMProvider:
    """Factory creating text or multimodal chat clients from .env settings."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self._client_cache: dict[str, ChatOllama | ChatOpenAI] = {}

    def get_client(self, model_name: str, temperature: Optional[float] = None):
        """Return a cached LangChain chat model client for the chosen backend."""
        temp = self.settings.llm_temperature if temperature is None else temperature
        cache_key = f"{self.settings.llm_backend}:{model_name}:{temp}"
        if cache_key in self._client_cache:
            return self._client_cache[cache_key]

        if self.settings.llm_backend == "ollama":
            client = ChatOllama(
                model=model_name,
                base_url=self.settings.ollama_base_url,
                temperature=temp,
                num_ctx=self.settings.llm_context_window,
                client_kwargs={"timeout": self.settings.llm_request_timeout},
            )
        else:
            client = ChatOpenAI(
                model=model_name,
                base_url=self.settings.openai_base_url,
                api_key=self.settings.openai_api_key,
                temperature=temp,
                timeout=self.settings.llm_request_timeout,
                max_retries=self.settings.llm_max_retries,
            )

        self._client_cache[cache_key] = client
        return client

    @retry(
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=1, min=1, max=8),
        reraise=True,
    )
    def invoke_text(self, model_name: str, system_prompt: str, user_prompt: str) -> str:
        """Execute a standard text completion call with retries."""
        client = self.get_client(model_name)
        messages = [
            SystemMessage(content=system_prompt),
            HumanMessage(content=user_prompt),
        ]
        response = client.invoke(messages)
        return str(response.content).strip()

    @retry(
        stop=stop_after_attempt(2),
        wait=wait_exponential(multiplier=1, min=2, max=8),
        reraise=True,
    )
    def invoke_vision(
        self,
        model_name: str,
        system_prompt: str,
        user_prompt: str,
        image: Image.Image,
    ) -> str:
        """Execute a multimodal vision prompt using base64 data URI format."""
        client = self.get_client(model_name, temperature=0.05)
        b64 = encode_image_base64(image, max_dim=self.settings.vision_max_image_dim)
        messages = [
            SystemMessage(content=system_prompt),
            HumanMessage(
                content=[
                    {"type": "text", "text": user_prompt},
                    {
                        "type": "image_url",
                        "image_url": {"url": f"data:image/jpeg;base64,{b64}"},
                    },
                ]
            ),
        ]
        response = client.invoke(messages)
        return str(response.content).strip()
`,
  },
  {
    path: 'ingestion/__init__.py',
    name: '__init__.py',
    category: 'ingestion',
    language: 'python',
    summary: 'Package marker for PDF structural extraction.',
    content: `from ingestion.pdf_loader import extract_pdf_pages

__all__ = ["extract_pdf_pages"]
`,
  },
  {
    path: 'ingestion/pdf_loader.py',
    name: 'pdf_loader.py',
    category: 'ingestion',
    language: 'python',
    summary: 'Hybrid PyMuPDF + pdfplumber parser extracting headings, prose, raster figures, vector-chart page renders, and multi-page tables.',
    content: String.raw`"""Hybrid structural PDF parser combining PyMuPDF (fitz) and pdfplumber."""

from __future__ import annotations

from io import BytesIO
from pathlib import Path
from typing import Iterator, List

import fitz  # PyMuPDF
import pdfplumber
from PIL import Image

from agents.state import DocumentPageBundle, RawImage, RawTable
from config import Settings


def _extract_heading_hints(page: fitz.Page) -> List[str]:
    """Identify likely section headings using font size relative to page median."""
    blocks = page.get_text("dict").get("blocks", [])
    font_sizes: List[float] = []
    candidates: List[tuple[float, str]] = []

    for block in blocks:
        if block.get("type") != 0:
            continue
        for line in block.get("lines", []):
            spans = line.get("spans", [])
            if not spans:
                continue
            text = "".join(s.get("text", "") for s in spans).strip()
            max_size = max(float(s.get("size", 0.0)) for s in spans)
            if text:
                font_sizes.append(max_size)
                candidates.append((max_size, text))

    if not font_sizes:
        return []

    sorted_sizes = sorted(font_sizes)
    median_size = sorted_sizes[len(sorted_sizes) // 2]
    headings: List[str] = []
    for size, text in candidates:
        if size >= median_size * 1.18 and 3 <= len(text) <= 140:
            if text not in headings:
                headings.append(text)
    return headings[:8]


def _extract_images_from_page(
    doc: fitz.Document,
    page: fitz.Page,
    page_number: int,
    settings: Settings,
) -> List[RawImage]:
    """Extract embedded raster figures and optionally render vector-rich diagram pages."""
    images: List[RawImage] = []
    seen_xrefs: set[int] = set()

    for img_idx, img_info in enumerate(page.get_images(full=True), start=1):
        xref = img_info[0]
        if xref in seen_xrefs:
            continue
        seen_xrefs.add(xref)
        try:
            base = doc.extract_image(xref)
            raw_bytes = base["image"]
            pil_img = Image.open(BytesIO(raw_bytes))
            width, height = pil_img.size
            if width * height < settings.min_image_area_px:
                continue
            # Filter thin decorative rules/banners
            aspect = max(width / max(height, 1), height / max(width, 1))
            if aspect > 8.5:
                continue
            images.append(
                RawImage(
                    image_id=f"p{page_number}_img{img_idx}",
                    image=pil_img.convert("RGB"),
                    kind="embedded_image",
                )
            )
        except Exception:
            continue

    # Detect vector charts/diagrams that are not stored as raster images
    if settings.render_vector_chart_pages and not images:
        drawings = page.get_drawings()
        if len(drawings) >= 25:
            pix = page.get_pixmap(dpi=150, alpha=False)
            page_img = Image.open(BytesIO(pix.tobytes("png"))).convert("RGB")
            images.append(
                RawImage(
                    image_id=f"p{page_number}_vector_chart",
                    image=page_img,
                    kind="rendered_page_diagram",
                )
            )

    return images


def _is_continuation_table(prev_rows: List[List[str]], curr_rows: List[List[str]]) -> bool:
    """Heuristic check for multi-page table continuations sharing column count."""
    if not prev_rows or not curr_rows:
        return False
    prev_cols = len(prev_rows[0])
    curr_cols = len(curr_rows[0])
    if prev_cols != curr_cols or prev_cols < 2:
        return False
    prev_header = [c.strip().lower() for c in prev_rows[0]]
    curr_header = [c.strip().lower() for c in curr_rows[0]]
    # Either repeated header row or pure data row immediately continuing columns
    if prev_header == curr_header:
        return True
    first_curr_has_numbers = any(any(ch.isdigit() for ch in cell) for cell in curr_rows[0])
    return first_curr_has_numbers


def _clean_rows(raw_rows: List[List[str | None]]) -> List[List[str]]:
    cleaned: List[List[str]] = []
    for row in raw_rows:
        cells = [(cell or "").replace("\n", " ").strip() for cell in row]
        if any(cells):
            cleaned.append(cells)
    return cleaned


def extract_pdf_pages(pdf_path: Path, settings: Settings) -> Iterator[DocumentPageBundle]:
    """Stream structured DocumentPageBundle objects page-by-page to keep RAM low."""
    doc_name = pdf_path.name
    fitz_doc = fitz.open(str(pdf_path))
    prev_page_last_table: List[List[str]] | None = None
    prev_page_table_id: str | None = None

    try:
        total_pages = min(len(fitz_doc), settings.max_pages_per_file)
        with pdfplumber.open(str(pdf_path)) as plumber_doc:
            for idx in range(total_pages):
                page_number = idx + 1
                fitz_page = fitz_doc[idx]
                plumber_page = plumber_doc.pages[idx]

                raw_text = fitz_page.get_text("text", sort=True).strip()
                headings = _extract_heading_hints(fitz_page)
                images = _extract_images_from_page(fitz_doc, fitz_page, page_number, settings)

                tables: List[RawTable] = []
                extracted_tables = plumber_page.extract_tables() or []
                for t_idx, raw_table in enumerate(extracted_tables, start=1):
                    rows = _clean_rows(raw_table)
                    if len(rows) < 2:
                        continue
                    continued_from = None
                    if t_idx == 1 and prev_page_last_table and _is_continuation_table(prev_page_last_table, rows):
                        continued_from = prev_page_table_id
                    table_id = f"p{page_number}_tbl{t_idx}"
                    tables.append(
                        RawTable(
                            table_id=table_id,
                            rows=rows,
                            continued_from=continued_from,
                        )
                    )
                    prev_page_last_table = rows
                    prev_page_table_id = table_id

                if not extracted_tables:
                    prev_page_last_table = None
                    prev_page_table_id = None

                yield DocumentPageBundle(
                    source=doc_name,
                    page=page_number,
                    total_pages=total_pages,
                    raw_text=raw_text,
                    headings=headings,
                    tables=tables,
                    images=images,
                )
    finally:
        fitz_doc.close()
`,
  },
  {
    path: 'agents/__init__.py',
    name: '__init__.py',
    category: 'agents',
    language: 'python',
    summary: 'Package marker for the four specialized agents.',
    content: `from agents.orchestrator import MultiAgentRAGOrchestrator

__all__ = ["MultiAgentRAGOrchestrator"]
`,
  },
  {
    path: 'agents/state.py',
    name: 'state.py',
    category: 'agents',
    language: 'python',
    summary: 'TypedDict state contracts passed between LangGraph nodes during ingestion and Q&A synthesis.',
    content: `"""Shared LangGraph state definitions for ingestion and grounded Q&A."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Annotated, List, Literal, Optional, TypedDict
import operator

from PIL import Image


Modality = Literal["text", "table", "vision"]


@dataclass
class RawImage:
    image_id: str
    image: Image.Image
    kind: Literal["embedded_image", "rendered_page_diagram"]


@dataclass
class RawTable:
    table_id: str
    rows: List[List[str]]
    continued_from: Optional[str] = None


@dataclass
class DocumentPageBundle:
    source: str
    page: int
    total_pages: int
    raw_text: str
    headings: List[str] = field(default_factory=list)
    tables: List[RawTable] = field(default_factory=list)
    images: List[RawImage] = field(default_factory=list)


@dataclass
class ExtractedArtifact:
    artifact_id: str
    source: str
    page: int
    modality: Modality
    content: str
    section_hint: str = ""


class IngestionState(TypedDict):
    bundle: DocumentPageBundle
    enable_vision: bool
    enable_tables: bool
    artifacts: Annotated[List[ExtractedArtifact], operator.add]


class QueryState(TypedDict):
    question: str
    top_k: int
    modality_filter: Optional[str]
    retrieved: List[dict]
    answer: str
    citations: List[dict]
`,
  },
  {
    path: 'agents/vision_agent.py',
    name: 'vision_agent.py',
    category: 'agents',
    language: 'python',
    summary: 'Vision & Chart Agent translating diagrams, plots, and embedded figures into citation-ready structured summaries.',
    content: String.raw`"""Vision & Chart Agent powered by an open-source multimodal VLM."""

from __future__ import annotations

from typing import List

from agents.state import DocumentPageBundle, ExtractedArtifact
from config import Settings
from llm.provider import LLMProvider


VISION_SYSTEM_PROMPT = (
    "You are a precise technical diagram, chart, and image analyst. "
    "Describe only what is visibly supported by the image. "
    "Extract exact chart titles, axis labels, units, legends, key numeric values, "
    "trends, anomalies, and component relationships in clear prose and bullet points. "
    "If the image is purely decorative (e.g., a logo or divider), respond with: SKIP_DECORATIVE."
)


class VisionChartAgent:
    """Interprets embedded PDF images and rendered vector chart pages."""

    def __init__(self, provider: LLMProvider, settings: Settings) -> None:
        self.provider = provider
        self.settings = settings

    def process_page(self, bundle: DocumentPageBundle) -> List[ExtractedArtifact]:
        if not bundle.images:
            return []

        artifacts: List[ExtractedArtifact] = []
        section_hint = bundle.headings[0] if bundle.headings else ""
        context_preview = bundle.raw_text[:350].replace("\n", " ")

        for raw_img in bundle.images:
            user_prompt = (
                f"Document: {bundle.source} (Page {bundle.page})\n"
                f"Visual Type: {raw_img.kind}\n"
                f"Nearby heading: {section_hint or 'Unknown'}\n"
                f"Surrounding page text excerpt: {context_preview}\n\n"
                "Provide a thorough, searchable technical summary including exact labels, "
                "units, data points, and structural connections shown in this visual."
            )
            try:
                summary = self.provider.invoke_vision(
                    model_name=self.settings.vision_model,
                    system_prompt=VISION_SYSTEM_PROMPT,
                    user_prompt=user_prompt,
                    image=raw_img.image,
                )
            except Exception as exc:
                summary = f"[Vision analysis unavailable for {raw_img.image_id}: {type(exc).__name__}]"

            if summary.strip().upper().startswith("SKIP_DECORATIVE"):
                continue

            formatted = (
                f"Figure Summary ({raw_img.image_id}, {bundle.source}, p. {bundle.page}):\n"
                f"{summary}"
            )
            artifacts.append(
                ExtractedArtifact(
                    artifact_id=f"{bundle.source}_p{bundle.page}_{raw_img.image_id}",
                    source=bundle.source,
                    page=bundle.page,
                    modality="vision",
                    content=formatted,
                    section_hint=section_hint,
                )
            )
        return artifacts
`,
  },
  {
    path: 'agents/table_agent.py',
    name: 'table_agent.py',
    category: 'agents',
    language: 'python',
    summary: 'Table Extraction Agent pairing pdfplumber grids with reasoning LLMs to preserve row/column relationships and multi-page headers.',
    content: String.raw`"""Table Extraction Agent combining structural grids with LLM normalization."""

from __future__ import annotations

from typing import List

from agents.state import DocumentPageBundle, ExtractedArtifact
from config import Settings
from llm.provider import LLMProvider


TABLE_SYSTEM_PROMPT = (
    "You are a structured data extraction specialist. Given a raw table parsed from a PDF, "
    "preserve every row/column relationship with zero fabricated values. "
    "Output:\n"
    "1. A concise one-sentence title/purpose of the table.\n"
    "2. A clean Markdown table with accurate column headers.\n"
    "3. Key row-by-row facts in plain text so vector search matches specific metrics and labels."
)


def rows_to_markdown(rows: List[List[str]]) -> str:
    """Convert raw pdfplumber matrix rows into deterministic Markdown fallback."""
    if not rows:
        return ""
    col_count = max(len(r) for r in rows)
    normalized = [r + [""] * (col_count - len(r)) for r in rows]
    header = normalized[0]
    sep = ["---"] * col_count
    lines = [
        "| " + " | ".join(header) + " |",
        "| " + " | ".join(sep) + " |",
    ]
    for row in normalized[1:]:
        lines.append("| " + " | ".join(row) + " |")
    return "\n".join(lines)


class TableExtractionAgent:
    """Normalizes complex and multi-page tables without losing cell bindings."""

    def __init__(self, provider: LLMProvider, settings: Settings) -> None:
        self.provider = provider
        self.settings = settings
        self._last_header_by_doc: dict[str, List[str]] = {}

    def process_page(self, bundle: DocumentPageBundle) -> List[ExtractedArtifact]:
        if not bundle.tables:
            return []

        artifacts: List[ExtractedArtifact] = []
        section_hint = bundle.headings[0] if bundle.headings else ""

        for raw_table in bundle.tables:
            rows = list(raw_table.rows)
            if raw_table.continued_from and bundle.source in self._last_header_by_doc:
                prev_header = self._last_header_by_doc[bundle.source]
                curr_first = [c.strip().lower() for c in rows[0]]
                if curr_first != [c.strip().lower() for c in prev_header]:
                    rows = [prev_header] + rows

            self._last_header_by_doc[bundle.source] = rows[0]
            raw_md = rows_to_markdown(rows)

            continuation_note = (
                f"Continued from {raw_table.continued_from}. " if raw_table.continued_from else ""
            )
            user_prompt = (
                f"Document: {bundle.source} (Page {bundle.page})\n"
                f"Section: {section_hint or 'Unknown'}\n"
                f"{continuation_note}\n"
                f"Raw extracted table:\n{raw_md}\n\n"
                "Normalize headers, preserve exact numbers/units, and write searchable row facts."
            )

            try:
                structured = self.provider.invoke_text(
                    model_name=self.settings.table_model,
                    system_prompt=TABLE_SYSTEM_PROMPT,
                    user_prompt=user_prompt,
                )
            except Exception:
                structured = raw_md

            content = (
                f"Table ({raw_table.table_id}, {bundle.source}, p. {bundle.page}):\n"
                f"{continuation_note}{structured}"
            )
            artifacts.append(
                ExtractedArtifact(
                    artifact_id=f"{bundle.source}_p{bundle.page}_{raw_table.table_id}",
                    source=bundle.source,
                    page=bundle.page,
                    modality="table",
                    content=content,
                    section_hint=section_hint,
                )
            )
        return artifacts
`,
  },
  {
    path: 'agents/text_agent.py',
    name: 'text_agent.py',
    category: 'agents',
    language: 'python',
    summary: 'Text & Narrative Agent processing body copy, headings, and optional contextual prefixes for long-book recall.',
    content: String.raw`"""Text & Narrative Agent for standard prose, headings, and paragraphs."""

from __future__ import annotations

import re
from typing import List

from agents.state import DocumentPageBundle, ExtractedArtifact
from config import Settings
from llm.provider import LLMProvider


CONTEXT_SYSTEM_PROMPT = (
    "Write a single concise sentence (max 25 words) identifying the topic, entities, "
    "and section context of the provided PDF page excerpt. Do not summarize every detail."
)


def _normalize_whitespace(text: str) -> str:
    """Fix broken PDF hyphenation and collapse excessive blank lines."""
    text = re.sub(r"-\s*\n\s*", "", text)
    text = re.sub(r"[ \t]{2,}", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


class TextNarrativeAgent:
    """Cleans body prose and attaches optional LLM contextual headers."""

    def __init__(self, provider: LLMProvider, settings: Settings) -> None:
        self.provider = provider
        self.settings = settings

    def process_page(self, bundle: DocumentPageBundle) -> List[ExtractedArtifact]:
        cleaned = _normalize_whitespace(bundle.raw_text)
        if len(cleaned) < 25:
            return []

        section_hint = " > ".join(bundle.headings[:3]) if bundle.headings else ""
        context_line = ""

        # Optional contextual retrieval boost (toggle via ENABLE_CONTEXTUAL_HEADERS=true)
        if self.settings.enable_contextual_headers and len(cleaned) > 120:
            try:
                context_line = self.provider.invoke_text(
                    model_name=self.settings.text_model,
                    system_prompt=CONTEXT_SYSTEM_PROMPT,
                    user_prompt=(
                        f"Document: {bundle.source} (Page {bundle.page})\n"
                        f"Headings: {section_hint or 'None'}\n\n"
                        f"Excerpt:\n{cleaned[:1800]}"
                    ),
                )
            except Exception:
                context_line = ""

        header_parts = [f"Source: {bundle.source} | Page {bundle.page}"]
        if section_hint:
            header_parts.append(f"Section: {section_hint}")
        if context_line:
            header_parts.append(f"Context: {context_line}")

        content = "\n".join(header_parts) + "\n\n" + cleaned
        return [
            ExtractedArtifact(
                artifact_id=f"{bundle.source}_p{bundle.page}_text",
                source=bundle.source,
                page=bundle.page,
                modality="text",
                content=content,
                section_hint=section_hint,
            )
        ]
`,
  },
  {
    path: 'agents/orchestrator.py',
    name: 'orchestrator.py',
    category: 'agents',
    language: 'python',
    summary: 'LangGraph multi-agent orchestration wiring conditional page ingestion, unified vector indexing, and grounded citation synthesis.',
    content: String.raw`"""LangGraph Orchestrator combining Vision, Table, Text, and Synthesis agents."""

from __future__ import annotations

from pathlib import Path
from typing import Callable, List, Optional

from langgraph.graph import END, START, StateGraph

from agents.state import DocumentPageBundle, IngestionState, QueryState
from agents.table_agent import TableExtractionAgent
from agents.text_agent import TextNarrativeAgent
from agents.vision_agent import VisionChartAgent
from config import Settings
from ingestion.pdf_loader import extract_pdf_pages
from llm.provider import LLMProvider
from rag.chunker import build_chunks
from rag.vectorstore import HybridVectorStore


SYNTHESIS_SYSTEM_PROMPT = (
    "You are an expert technical research analyst answering questions STRICTLY from the "
    "retrieved evidence blocks provided below. Rules:\n"
    "1. Cite every factual claim inline using the bracketed reference ID and exact document + page, "
    "for example: [1] (Manual.pdf, p. 14).\n"
    "2. Distinguish data from tables, figures/charts, and body text when helpful.\n"
    "3. If the provided evidence is insufficient to answer fully, state clearly what is missing "
    "instead of guessing or inventing values.\n"
    "4. Structure complex answers with crisp headings and bullet points."
)


class MultiAgentRAGOrchestrator:
    """Coordinates both the ingestion graph and the grounded Q&A synthesis graph."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.provider = LLMProvider(settings)
        self.vision_agent = VisionChartAgent(self.provider, settings)
        self.table_agent = TableExtractionAgent(self.provider, settings)
        self.text_agent = TextNarrativeAgent(self.provider, settings)
        self.vectorstore = HybridVectorStore(settings)

        self.ingestion_graph = self._build_ingestion_graph()
        self.query_graph = self._build_query_graph()

    def _build_ingestion_graph(self):
        """Conditional LangGraph workflow: skips VLM/table nodes when absent on a page."""
        graph = StateGraph(IngestionState)

        def text_node(state: IngestionState):
            return {"artifacts": self.text_agent.process_page(state["bundle"])}

        def table_node(state: IngestionState):
            if not state["enable_tables"] or not state["bundle"].tables:
                return {"artifacts": []}
            return {"artifacts": self.table_agent.process_page(state["bundle"])}

        def vision_node(state: IngestionState):
            if not state["enable_vision"] or not state["bundle"].images:
                return {"artifacts": []}
            return {"artifacts": self.vision_agent.process_page(state["bundle"])}

        graph.add_node("text_agent", text_node)
        graph.add_node("table_agent", table_node)
        graph.add_node("vision_agent", vision_node)

        # Sequential order keeps peak GPU memory predictable on free 16 GB T4 GPUs
        graph.add_edge(START, "text_agent")
        graph.add_edge("text_agent", "table_agent")
        graph.add_edge("table_agent", "vision_agent")
        graph.add_edge("vision_agent", END)
        return graph.compile()

    def _build_query_graph(self):
        """Grounded retrieval + citation-enforced synthesis graph."""
        graph = StateGraph(QueryState)

        def retrieve_node(state: QueryState):
            hits = self.vectorstore.search(
                query=state["question"],
                top_k=state["top_k"],
                modality_filter=state.get("modality_filter"),
            )
            return {"retrieved": hits}

        def synthesize_node(state: QueryState):
            hits = state["retrieved"]
            if not hits:
                return {
                    "answer": "No relevant passages were found in the indexed documents. Upload PDFs first or broaden your query.",
                    "citations": [],
                }

            evidence_blocks: List[str] = []
            citations: List[dict] = []
            for idx, hit in enumerate(hits, start=1):
                meta = hit["metadata"]
                source = meta.get("source", "Unknown")
                page = meta.get("page", "?")
                modality = meta.get("modality", "text")
                score = float(hit.get("score", 0.0))
                evidence_blocks.append(
                    f"[{idx}] Document: {source} | Page: {page} | Modality: {modality}\n"
                    f"{hit['text']}"
                )
                citations.append(
                    {
                        "id": idx,
                        "source": source,
                        "page": page,
                        "modality": modality,
                        "score": score,
                        "excerpt": hit["text"],
                    }
                )

            user_prompt = (
                f"Question: {state['question']}\n\n"
                f"Retrieved Evidence:\n\n" + "\n\n---\n\n".join(evidence_blocks)
            )
            answer = self.provider.invoke_text(
                model_name=self.settings.orchestrator_model,
                system_prompt=SYNTHESIS_SYSTEM_PROMPT,
                user_prompt=user_prompt,
            )
            return {"answer": answer, "citations": citations}

        graph.add_node("retrieve", retrieve_node)
        graph.add_node("synthesize", synthesize_node)
        graph.add_edge(START, "retrieve")
        graph.add_edge("retrieve", "synthesize")
        graph.add_edge("synthesize", END)
        return graph.compile()

    def ingest_pdf(
        self,
        pdf_path: Path,
        enable_vision: bool = True,
        enable_tables: bool = True,
        progress_callback: Optional[Callable[[int, int], None]] = None,
    ) -> dict:
        """Process a full PDF document page-by-page and persist multimodal chunks."""
        all_artifacts = []
        pages_seen = 0

        for bundle in extract_pdf_pages(pdf_path, self.settings):
            pages_seen += 1
            if progress_callback:
                progress_callback(bundle.page, bundle.total_pages)

            result = self.ingestion_graph.invoke(
                {
                    "bundle": bundle,
                    "enable_vision": enable_vision,
                    "enable_tables": enable_tables,
                    "artifacts": [],
                }
            )
            all_artifacts.extend(result["artifacts"])

        chunks = build_chunks(
            artifacts=all_artifacts,
            chunk_size=self.settings.chunk_size,
            chunk_overlap=self.settings.chunk_overlap,
        )
        indexed = self.vectorstore.add_documents(chunks)

        return {
            "document": pdf_path.name,
            "pages": pages_seen,
            "text_artifacts": sum(1 for a in all_artifacts if a.modality == "text"),
            "table_artifacts": sum(1 for a in all_artifacts if a.modality == "table"),
            "vision_artifacts": sum(1 for a in all_artifacts if a.modality == "vision"),
            "chunks_indexed": indexed,
        }

    def ask(
        self,
        question: str,
        top_k: Optional[int] = None,
        modality_filter: Optional[str] = None,
    ) -> dict:
        """Execute grounded Q&A returning synthesized answer and citation metadata."""
        final_state = self.query_graph.invoke(
            {
                "question": question,
                "top_k": top_k or self.settings.top_k_results,
                "modality_filter": modality_filter,
                "retrieved": [],
                "answer": "",
                "citations": [],
            }
        )
        return {
            "answer": final_state["answer"],
            "citations": final_state["citations"],
        }
`,
  },
];
