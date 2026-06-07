import uuid

from app.features.profile.models import (
    Profile,
    ProfileEducation,
    ProfileExperience,
    ProfileProject,
    ProfileSkill,
)
from app.features.profile.schemas import ProfileResponse


def test_profile_response_from_orm_with_null_jsonb_lists():
    profile = Profile(id=uuid.uuid4(), user_id=uuid.uuid4(), full_name="Ada")
    profile.experiences = [
        ProfileExperience(
            id=uuid.uuid4(),
            profile_id=profile.id,
            title="Engineer",
            company="Acme",
            start_date="2020-01",
            achievements=None,
            tech_stack=None,
        )
    ]
    profile.projects = [
        ProfileProject(
            id=uuid.uuid4(),
            profile_id=profile.id,
            name="JobPilot",
            role="Lead",
            description="App",
            tech_stack=None,
        )
    ]
    profile.skills = [
        ProfileSkill(
            id=uuid.uuid4(),
            profile_id=profile.id,
            category="Languages",
            skills=None,
        )
    ]
    profile.education = [
        ProfileEducation(
            id=uuid.uuid4(),
            profile_id=profile.id,
            degree="BSc",
            institution="MIT",
            start_date="2016-09",
        )
    ]
    profile.achievements = []

    response = ProfileResponse.model_validate(profile)

    assert response.full_name == "Ada"
    assert response.experiences[0].achievements == []
    assert response.experiences[0].tech_stack == []
    assert response.projects[0].tech_stack == []
    assert response.skills[0].skills == []
