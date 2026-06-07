import time
from collections import defaultdict

from fastapi import HTTPException, status

# In-process sliding window — replace with Redis for multi-instance production.
_buckets: dict[str, list[float]] = defaultdict(list)


def check_rate_limit(key: str, limit: int, window_seconds: int) -> None:
    now = time.time()
    window_start = now - window_seconds
    hits = [t for t in _buckets[key] if t > window_start]
    if len(hits) >= limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Rate limit exceeded. Try again shortly.",
            headers={"Retry-After": str(window_seconds)},
        )
    hits.append(now)
    _buckets[key] = hits
