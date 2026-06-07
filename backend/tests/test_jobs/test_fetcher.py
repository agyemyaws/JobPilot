import pytest

from app.features.jobs.pipeline.fetcher import _normalize_url


def test_normalize_url_adds_https():
    assert _normalize_url("example.com/job") == "https://example.com/job"


def test_normalize_url_preserves_scheme():
    assert _normalize_url("https://jobs.example.com/123") == "https://jobs.example.com/123"
