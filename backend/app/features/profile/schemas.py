import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field, field_validator


class PersonalInput(BaseModel):
    full_name: str | None = None
    current_title: str | None = None
    location: str | None = None
    summary: str | None = None
    linkedin_url: str | None = None
    github_url: str | None = None


class ExperienceInput(BaseModel):
    title: str
    company: str
    start_date: str
    end_date: str | None = None
    achievements: list[str] = Field(default_factory=list)
    tech_stack: list[str] = Field(default_factory=list)


class ProjectInput(BaseModel):
    name: str
    role: str
    description: str
    tech_stack: list[str] = Field(default_factory=list)
    metric: str | None = None


class SkillsInput(BaseModel):
    category: str
    skills: list[str] = Field(default_factory=list)


class AchievementInput(BaseModel):
    title: str
    context: str
    description: str
    metric: str
    skills_demonstrated: list[str] = Field(default_factory=list)


class EducationInput(BaseModel):
    degree: str
    institution: str
    grade: str | None = None
    start_date: str
    end_date: str | None = None
    description: str | None = None


class ProfileRecordResponse(BaseModel):
    id: uuid.UUID
    message: str = "saved"


class ExperienceResponse(ExperienceInput):
    id: uuid.UUID

    model_config = {"from_attributes": True}

    @field_validator("achievements", "tech_stack", mode="before")
    @classmethod
    def empty_list_if_none(cls, value: list[str] | None) -> list[str]:
        return value or []


class ProjectResponse(ProjectInput):
    id: uuid.UUID

    model_config = {"from_attributes": True}

    @field_validator("tech_stack", mode="before")
    @classmethod
    def empty_list_if_none(cls, value: list[str] | None) -> list[str]:
        return value or []


class SkillsResponse(SkillsInput):
    id: uuid.UUID

    model_config = {"from_attributes": True}

    @field_validator("skills", mode="before")
    @classmethod
    def empty_list_if_none(cls, value: list[str] | None) -> list[str]:
        return value or []


class AchievementResponse(AchievementInput):
    id: uuid.UUID

    model_config = {"from_attributes": True}

    @field_validator("skills_demonstrated", mode="before")
    @classmethod
    def empty_list_if_none(cls, value: list[str] | None) -> list[str]:
        return value or []


class EducationResponse(EducationInput):
    id: uuid.UUID

    model_config = {"from_attributes": True}


class ProfileResponse(BaseModel):
    id: uuid.UUID | None = None
    full_name: str | None = None
    current_title: str | None = None
    location: str | None = None
    summary: str | None = None
    linkedin_url: str | None = None
    github_url: str | None = None
    experiences: list[ExperienceResponse] = Field(default_factory=list)
    projects: list[ProjectResponse] = Field(default_factory=list)
    skills: list[SkillsResponse] = Field(default_factory=list)
    achievements: list[AchievementResponse] = Field(default_factory=list)
    education: list[EducationResponse] = Field(default_factory=list)

    model_config = {"from_attributes": True}


class ProfileChunkResponse(BaseModel):
    id: uuid.UUID
    source_type: str
    source_id: uuid.UUID
    content: str
    metadata: dict[str, Any]
    created_at: datetime

    model_config = {"from_attributes": True}
