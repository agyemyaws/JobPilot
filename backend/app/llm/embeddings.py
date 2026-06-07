import asyncio
from functools import lru_cache

from app.config import get_settings

_model = None


@lru_cache
def _load_model():
    from sentence_transformers import SentenceTransformer

    settings = get_settings()
    return SentenceTransformer(settings.embedding_model)


def preload_model() -> None:
    """Load the embedding model once at startup (avoids multi-minute first request)."""
    _load_model()


def embed_text(text: str) -> list[float]:
    settings = get_settings()
    if settings.is_production:
        raise NotImplementedError("Vertex AI embeddings are not configured yet")
    model = _load_model()
    vector = model.encode(text, normalize_embeddings=True)
    return vector.tolist()


async def embed_text_async(text: str) -> list[float]:
    return await asyncio.to_thread(embed_text, text)
