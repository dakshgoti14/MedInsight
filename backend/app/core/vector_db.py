"""Local ChromaDB vector store — no Docker required."""
import logging
import os
from typing import Optional
import chromadb
from chromadb.config import Settings as ChromaSettings
from app.core.config import settings

logger = logging.getLogger(__name__)
_chroma_client: Optional[chromadb.PersistentClient] = None


def get_chroma_client() -> chromadb.PersistentClient:
    global _chroma_client
    if _chroma_client is None:
        os.makedirs(settings.CHROMA_PERSIST_DIR, exist_ok=True)
        _chroma_client = chromadb.PersistentClient(
            path=settings.CHROMA_PERSIST_DIR,
            settings=ChromaSettings(anonymized_telemetry=False),
        )
        logger.info("ChromaDB initialised at %s", settings.CHROMA_PERSIST_DIR)
    return _chroma_client


def get_or_create_collection(name: str = "patient_records"):
    return get_chroma_client().get_or_create_collection(name=name, metadata={"hnsw:space": "cosine"})
