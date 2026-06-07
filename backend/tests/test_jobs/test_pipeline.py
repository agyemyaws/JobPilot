import pytest

from app.features.jobs.pipeline.content_utils import (
    content_quality,
    focus_job_sections,
    normalize_parsed_jd,
    prepare_jd_text,
    strip_jina_preamble,
)
from app.features.jobs.pipeline.extractor import extract_main_text
from app.features.jobs.pipeline.fetcher import _normalize_url


def test_normalize_url_adds_https():
    assert _normalize_url("example.com/job") == "https://example.com/job"


def test_normalize_url_preserves_scheme():
    assert _normalize_url("https://jobs.example.com/123") == "https://jobs.example.com/123"


def test_strip_jina_preamble():
    raw = """Title: Engineer at Acme
URL Source: https://example.com/job
Markdown Content:
---
# Senior Engineer

Build APIs."""
    cleaned = strip_jina_preamble(raw)
    assert cleaned.startswith("# Senior Engineer")
    assert "URL Source" not in cleaned


def test_content_quality_rejects_bot_wall():
    ok, reason = content_quality("Just a moment... Checking your browser before accessing the site.")
    assert not ok
    assert "blocked" in reason or "too little" in reason


def test_content_quality_accepts_realistic_posting():
    text = "Senior Engineer\n\n" + ("Design backend systems. " * 40)
    ok, _ = content_quality(text)
    assert ok


def test_prepare_jd_text_strips_jina_metadata():
    raw = strip_jina_preamble("Title: X\nMarkdown Content:\n\n" + ("Requirement: Python. " * 50))
    prepared = prepare_jd_text(raw)
    assert "Markdown Content" not in prepared
    assert "Python" in prepared


def test_focus_job_sections_prefers_requirements():
    prefix = "Home Careers Blog " * 50
    body = "Requirements: Python, FastAPI, PostgreSQL. " * 30
    long_text = prefix + body
    focused = focus_job_sections(long_text, max_len=2000)
    assert focused.lower().startswith("requirements")


def test_normalize_parsed_jd_dedupes_skills():
    result = normalize_parsed_jd(
        {
            "title": " Engineer ",
            "company": "Acme",
            "required_skills": ["Python", "python", "  Python  "],
            "preferred_skills": [],
            "responsibilities": ["Build APIs", "Build APIs"],
        }
    )
    assert result["title"] == "Engineer"
    assert result["required_skills"] == ["Python"]
    assert result["responsibilities"] == ["Build APIs"]


def test_extract_main_text_from_html():
    html = """
    <html><body>
    <nav>Home About</nav>
    <article>
    <h1>Backend Engineer</h1>
    <p>We are hiring a backend engineer to build scalable services.</p>
    <ul><li>Python experience</li><li>PostgreSQL</li></ul>
    </article>
    </body></html>
    """
    text = extract_main_text(html)
    assert "backend engineer" in text.lower()
    assert len(text) > 50
