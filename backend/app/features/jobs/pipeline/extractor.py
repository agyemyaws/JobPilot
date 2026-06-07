import re

import trafilatura

from app.features.jobs.pipeline.content_utils import (
    collapse_blank_lines,
    is_probably_html,
    strip_jina_preamble,
)

_NOISE_LINE_RE = re.compile(
    r"^(cookie|privacy policy|terms of (use|service)|sign in|log in|apply now|similar jobs|share this job)\b",
    re.I,
)


def _drop_noise_lines(text: str) -> str:
    kept: list[str] = []
    for line in text.splitlines():
        stripped = line.strip()
        if not stripped:
            kept.append("")
            continue
        if _NOISE_LINE_RE.match(stripped):
            continue
        kept.append(line)
    return collapse_blank_lines("\n".join(kept))


def extract_main_text(html_or_text: str) -> str:
    """Extract job-relevant text from HTML, markdown, or plain paste."""
    raw = html_or_text.strip()
    if not raw:
        return ""

    if is_probably_html(raw):
        extracted = trafilatura.extract(
            raw,
            include_comments=False,
            include_tables=True,
            favor_recall=True,
            deduplicate=True,
        )
        text = (extracted or raw).strip()
    else:
        text = strip_jina_preamble(raw)

    text = _drop_noise_lines(text)
    if len(text) < 120 and not is_probably_html(raw):
        return collapse_blank_lines(raw)
    return text
