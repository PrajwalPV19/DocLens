"""Local, bounded cache for a single-user demo."""
import os
from functools import lru_cache
from threading import RLock

import numpy as np

lock = RLock()


@lru_cache(maxsize=1)
def encoder():
    from sentence_transformers import SentenceTransformer
    return SentenceTransformer(os.getenv("DOCLENS_MODEL", "sentence-transformers/all-MiniLM-L6-v2"),
                               device="cpu")


def embed(texts):
    vectors = encoder().encode(list(texts), normalize_embeddings=True,
                               show_progress_bar=False, batch_size=16)
    return np.ascontiguousarray(vectors, dtype="float32")


@lru_cache(maxsize=2)
def build_index(texts):
    import faiss
    vectors = embed(texts)
    index = faiss.IndexFlatIP(vectors.shape[1])
    index.add(vectors)
    return index


def search(parts, question):
    with lock:
        index = build_index(tuple(p["text"] for p in parts))
        scores, ids = index.search(embed([question]), min(4, len(parts)))
    # Inner product of unit vectors is cosine similarity.
    return [dict(parts[i], similarity=round(float(score), 3))
            for score, i in zip(scores[0], ids[0]) if i >= 0 and score >= 0.25]
