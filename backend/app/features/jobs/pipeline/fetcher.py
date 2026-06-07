import httpx

from app.config import get_settings
from app.features.jobs.pipeline.content_utils import content_quality


def _normalize_url(url: str) -> str:
    cleaned = url.strip()
    if not cleaned.startswith(("http://", "https://")):
        cleaned = f"https://{cleaned}"
    return cleaned


def _browser_headers() -> dict[str, str]:
    return {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36"
        ),
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        "Cache-Control": "no-cache",
        "Sec-Fetch-Dest": "document",
        "Sec-Fetch-Mode": "navigate",
        "Sec-Fetch-Site": "none",
        "Upgrade-Insecure-Requests": "1",
    }


def _jina_base_headers() -> dict[str, str]:
    settings = get_settings()
    headers = {
        "Accept": "text/plain",
        "X-Respond-With": "markdown",
        "X-Timeout": "45",
        "X-With-Links-Summary": "false",
        "X-With-Images-Summary": "false",
        "X-Retain-Links": "false",
        "X-Remove-Overlay": "true",
    }
    if settings.jina_api_key:
        headers["Authorization"] = f"Bearer {settings.jina_api_key}"
    return headers


def _extract_jina_body(response: httpx.Response) -> str:
    content_type = response.headers.get("content-type", "")
    if "application/json" in content_type:
        payload = response.json()
        if isinstance(payload, dict):
            data = payload.get("data")
            if isinstance(data, dict) and data.get("content"):
                return str(data["content"]).strip()
            if payload.get("content"):
                return str(payload["content"]).strip()
    return response.text.strip()


async def _try_jina(
    client: httpx.AsyncClient,
    target: str,
    *,
    engine: str | None = None,
    use_proxy: bool = False,
    no_cache: bool = False,
    timeout_seconds: int = 45,
) -> tuple[str | None, str]:
    headers = _jina_base_headers()
    headers["X-Timeout"] = str(timeout_seconds)
    if engine:
        headers["X-Engine"] = engine
    if use_proxy:
        headers["X-Proxy"] = "auto"
    if no_cache:
        headers["X-No-Cache"] = "true"

    jina_url = f"https://r.jina.ai/{target}"
    try:
        response = await client.get(jina_url, headers=headers)
    except httpx.HTTPError as exc:
        return None, f"Jina request failed: {exc}"

    if response.status_code != 200:
        return None, f"Jina HTTP {response.status_code}"

    text = _extract_jina_body(response)
    ok, reason = content_quality(text)
    if ok:
        return text, "ok"
    return None, reason


async def _try_direct(client: httpx.AsyncClient, target: str) -> tuple[str | None, str]:
    try:
        response = await client.get(target, headers=_browser_headers())
        response.raise_for_status()
    except httpx.HTTPError as exc:
        return None, f"Direct fetch failed: {exc}"

    text = response.text.strip()
    ok, reason = content_quality(text)
    if ok:
        return text, "ok"
    return None, reason


async def fetch_url_content(url: str) -> str:
    """Fetch readable job page text using Jina Reader strategies, then direct HTML."""
    target = _normalize_url(url)
    settings = get_settings()
    errors: list[str] = []

    strategies: list[tuple[str, dict]] = [
        ("jina-auto", {"engine": None, "use_proxy": False, "no_cache": False, "timeout_seconds": 45}),
        ("jina-browser", {"engine": "browser", "use_proxy": False, "no_cache": False, "timeout_seconds": 60}),
        ("jina-browser-nocache", {"engine": "browser", "use_proxy": False, "no_cache": True, "timeout_seconds": 60}),
    ]
    if settings.jina_api_key:
        strategies.append(
            ("jina-browser-proxy", {"engine": "browser", "use_proxy": True, "no_cache": True, "timeout_seconds": 90})
        )

    async with httpx.AsyncClient(timeout=120.0, follow_redirects=True) as client:
        for name, kwargs in strategies:
            text, detail = await _try_jina(client, target, **kwargs)
            if text:
                return text
            errors.append(f"{name}: {detail}")

        text, detail = await _try_direct(client, target)
        if text:
            return text
        errors.append(f"direct: {detail}")

    detail = "; ".join(errors) if errors else "Unknown fetch error"
    hint = " Try pasting the job description instead."
    if not settings.jina_api_key:
        hint = " Add JINA_API_KEY to backend/.env for better results on blocked sites." + hint
    raise ValueError(f"Could not fetch job URL. {detail}.{hint}")
