import re
from typing import Any

from app.features.jobs.schemas import ParsedJD

MIN_USABLE_CHARS = 280
MAX_PARSE_CHARS = 16_000

# Bot walls and empty shells — checked on a lowercased prefix only.
BLOCKED_PREFIX_SNIPPETS = (
    "access denied",
    "403 forbidden",
    "404 not found",
    "please enable javascript",
    "enable javascript to view",
    "just a moment",
    "checking your browser",
    "cf-browser-verification",
    "complete the captcha",
    "unusual traffic from your computer",
    "automated access to this page",
    "request blocked",
    "sign in to linkedin",
    "you must log in",
    "page unavailable",
)

JINA_METADATA_PREFIXES = (
    "title:",
    "url source:",
    "published time:",
    "markdown content:",
    "warning:",
)

JOB_SECTION_MARKERS = (
    "responsibilities",
    "requirements",
    "qualifications",
    "what you'll do",
    "what you will do",
    "about the role",
    "about the job",
    "job description",
    "key responsibilities",
    "must have",
    "nice to have",
    "who you are",
    "what we're looking for",
    "what we are looking for",
)

_HTML_TAG_RE = re.compile(r"<\s*(html|body|div|p|h1|article|main)\b", re.I)


def is_probably_html(text: str) -> bool:
    sample = text[:8000]
    return bool(_HTML_TAG_RE.search(sample))


def strip_jina_preamble(text: str) -> str:
    lines = text.splitlines()
    start = 0
    for i, line in enumerate(lines):
        stripped = line.strip()
        lower = stripped.lower()
        if not stripped:
            continue
        if lower.startswith(JINA_METADATA_PREFIXES):
            continue
        if stripped == "---":
            start = i + 1
            continue
        if stripped.startswith("#") or len(stripped) > 40:
            start = i
            break
    cleaned = "\n".join(lines[start:]).strip()
    return cleaned or text.strip()


def collapse_blank_lines(text: str) -> str:
    return re.sub(r"\n{3,}", "\n\n", text.strip())


def looks_blocked_or_empty(text: str) -> bool:
    stripped = text.strip()
    if len(stripped) < MIN_USABLE_CHARS:
        return True
    prefix = stripped[:2500].lower()
    return any(snippet in prefix for snippet in BLOCKED_PREFIX_SNIPPETS)


def content_quality(text: str) -> tuple[bool, str]:
    stripped = text.strip()
    if not stripped:
        return False, "empty response"
    if len(stripped) < MIN_USABLE_CHARS:
        return False, f"too little content ({len(stripped)} chars)"
    if looks_blocked_or_empty(stripped):
        return False, "blocked page or bot wall detected"
    return True, "ok"


def focus_job_sections(text: str, max_len: int = MAX_PARSE_CHARS) -> str:
    """Trim long pages by prioritizing typical JD sections."""
    if len(text) <= max_len:
        return text

    lower = text.lower()
    skip_until = min(800, len(text) // 5)
    best_start = 0
    for marker in JOB_SECTION_MARKERS:
        idx = lower.find(marker, skip_until)
        if idx != -1 and (best_start == 0 or idx < best_start):
            best_start = idx

    if best_start > 0:
        focused = text[best_start:]
        if len(focused) >= MIN_USABLE_CHARS:
            text = focused

    if len(text) <= max_len:
        return text

    return text[: max_len - 60] + "\n\n[... posting truncated for length ...]\n"


def prepare_jd_text(raw_text: str) -> str:
    text = collapse_blank_lines(raw_text)
    if is_probably_html(text):
        return focus_job_sections(text)
    text = strip_jina_preamble(text)
    text = collapse_blank_lines(text)
    return focus_job_sections(text)


def _dedupe_strings(values: list[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for value in values:
        cleaned = re.sub(r"\s+", " ", value).strip()
        if not cleaned:
            continue
        key = cleaned.lower()
        if key in seen:
            continue
        seen.add(key)
        result.append(cleaned)
    return result


def normalize_parsed_jd(data: dict[str, Any]) -> dict[str, Any]:
    """Validate LLM output and normalize lists/strings."""
    coerced = ParsedJD.model_validate(data)
    payload = coerced.model_dump()
    payload["required_skills"] = _dedupe_strings(payload.get("required_skills") or [])
    payload["preferred_skills"] = _dedupe_strings(payload.get("preferred_skills") or [])
    payload["responsibilities"] = _dedupe_strings(payload.get("responsibilities") or [])
    for key in ("title", "company", "location", "seniority", "salary_range", "role_type"):
        value = payload.get(key)
        if isinstance(value, str):
            payload[key] = value.strip() or None
    return payload
