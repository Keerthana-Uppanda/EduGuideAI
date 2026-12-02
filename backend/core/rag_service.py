"""Retrieval (RAG) service for EDUguide AI.

Pipeline:  Document -> chunk -> (embed with Gemini when configured) -> store in SQLite
           Query    -> embed (or keyword-score) -> top-k chunks -> Gemini prompt

ChromaDB was replaced by a SQLite-backed store (core.SourceChunk) so the app installs on
Windows without native build tools. Embeddings are optional: without a Gemini key (or if
embedding fails) retrieval transparently falls back to keyword scoring.
"""

import logging
import math
import re
from collections import Counter

from . import ai_service
from .models import Document, SourceChunk

logger = logging.getLogger(__name__)

CHUNK_SIZE = 800
CHUNK_OVERLAP = 100
TOP_K = 4
MIN_KEYWORD_SCORE = 0.08
MIN_VECTOR_SCORE = 0.45

STOPWORDS = set(
    "a an the and or of to in on for with is are was were be been it this that these those at by from as "
    "what which who how can do does i my me you your we our about tell give show".split()
)


def _chunk_text(text: str, chunk_size: int = CHUNK_SIZE, overlap: int = CHUNK_OVERLAP) -> list[str]:
    text = text.strip()
    if not text:
        return []
    chunks, start = [], 0
    while start < len(text):
        piece = text[start : start + chunk_size].strip()
        if piece:
            chunks.append(piece)
        start += chunk_size - overlap
    return chunks


def _tokens(text: str) -> list[str]:
    return [t for t in re.findall(r"[a-z0-9]+", text.lower()) if t not in STOPWORDS and len(t) > 1]


def _cosine(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    na, nb = math.sqrt(sum(x * x for x in a)), math.sqrt(sum(y * y for y in b))
    return dot / (na * nb) if na and nb else 0.0


def index_document(doc: Document) -> dict:
    """(Re)build chunks for a document. Returns {"chunks": n, "embedded": bool}.

    Sets ingestion_status/is_indexed on the document. Never raises for embedding problems.
    """
    doc.chunks.all().delete()
    pieces = _chunk_text(doc.content)
    if not pieces:
        doc.ingestion_status, doc.is_indexed = "failed", False
        doc.ingestion_error = "The document has no text to index."
        doc.save(update_fields=["ingestion_status", "is_indexed", "ingestion_error", "updated_at"])
        return {"chunks": 0, "embedded": False}

    vectors, note = None, ""
    if ai_service.is_configured():
        try:
            vectors = ai_service.embed_texts(pieces, "RETRIEVAL_DOCUMENT")
        except ai_service.AIError as exc:
            note = f"Indexed with keyword search only ({exc.code})."
            logger.warning("Embedding skipped for doc %s: %s", doc.pk, exc.code)
    else:
        note = "Indexed with keyword search only (Gemini is not configured)."

    SourceChunk.objects.bulk_create(
        [
            SourceChunk(document=doc, index=i, text=t, embedding=(vectors[i] if vectors else None))
            for i, t in enumerate(pieces)
        ]
    )
    doc.ingestion_status, doc.is_indexed, doc.ingestion_error = "indexed", True, note
    doc.save(update_fields=["ingestion_status", "is_indexed", "ingestion_error", "updated_at"])
    return {"chunks": len(pieces), "embedded": vectors is not None}


def retrieve_context(query: str, category: str | None = None, n_results: int = TOP_K) -> list[dict]:
    """Return the best-matching chunks as dicts: text, title, category, doc_id, score, source info."""
    chunks = SourceChunk.objects.select_related("document").filter(
        document__is_indexed=True
    ).exclude(document__verification_status="rejected")
    if category:
        chunks = chunks.filter(document__category=category)
    chunks = list(chunks)
    if not chunks:
        return []

    scored: list[tuple[float, SourceChunk]] = []
    use_vectors = ai_service.is_configured() and any(c.embedding for c in chunks)
    if use_vectors:
        try:
            qvec = ai_service.embed_texts([query], "RETRIEVAL_QUERY")[0]
            scored = [(_cosine(qvec, c.embedding), c) for c in chunks if c.embedding]
            scored = [(s, c) for s, c in scored if s >= MIN_VECTOR_SCORE]
        except ai_service.AIError:
            use_vectors = False

    if not use_vectors:
        q_tokens = set(_tokens(query))
        if not q_tokens:
            return []
        df = Counter()
        chunk_tokens = []
        for c in chunks:
            toks = _tokens(c.text + " " + c.document.title)
            chunk_tokens.append(toks)
            df.update(set(toks))
        n = len(chunks)
        for c, toks in zip(chunks, chunk_tokens):
            tf = Counter(toks)
            score = sum(
                (1 + math.log(tf[t])) * (math.log((n + 1) / (df[t] + 0.5)) + 1)
                for t in q_tokens
                if tf[t]
            )
            norm = score / (len(q_tokens) * 3.5)  # roughly 0..1
            if norm >= MIN_KEYWORD_SCORE:
                scored.append((min(norm, 1.0), c))

    scored.sort(key=lambda x: x[0], reverse=True)
    out = []
    for score, c in scored[:n_results]:
        d = c.document
        out.append(
            {
                "text": c.text,
                "title": d.title,
                "category": d.category,
                "doc_id": d.pk,
                "score": round(score, 4),
                "source_url": d.source_url,
                "publisher": d.publisher,
                "verification_status": d.verification_status,
                "last_verified_at": d.last_verified_at.isoformat() if d.last_verified_at else None,
            }
        )
    return out


def build_citations(rag_context: list[dict]) -> list[dict]:
    """One citation per source document (deduplicated), in retrieval order."""
    seen, out = set(), []
    for c in rag_context:
        if c["doc_id"] in seen:
            continue
        seen.add(c["doc_id"])
        out.append(
            {
                "index": len(out) + 1,
                "doc_id": c["doc_id"],
                "title": c["title"],
                "publisher": c.get("publisher", ""),
                "source_url": c.get("source_url", ""),
                "verification_status": c.get("verification_status", "unverified"),
                "last_verified_at": c.get("last_verified_at"),
                "score": c["score"],
                "snippet": c["text"][:220],
            }
        )
    return out


def delete_document_chunks(doc_id: int) -> None:
    SourceChunk.objects.filter(document_id=doc_id).delete()


def get_collection_stats() -> dict:
    docs = Document.objects.count()
    return {
        "backend": "sqlite",
        "document_count": docs,
        "indexed_documents": Document.objects.filter(is_indexed=True).count(),
        "chunk_count": SourceChunk.objects.count(),
        "embedded_chunks": SourceChunk.objects.exclude(embedding__isnull=True).count(),
        "status": "ok",
    }
