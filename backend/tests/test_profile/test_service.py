import uuid

from app.features.profile.service import _build_experience_text
from app.features.profile.models import ProfileExperience


def test_build_experience_text():
    exp = ProfileExperience(
        profile_id=uuid.uuid4(),
        title="ML Engineer",
        company="Acme",
        start_date="2023-01",
        end_date=None,
        achievements=["Built RAG pipeline"],
        tech_stack=["Python", "FastAPI"],
    )
    text = _build_experience_text(exp)
    assert "ML Engineer" in text
    assert "Acme" in text
    assert "RAG pipeline" in text
