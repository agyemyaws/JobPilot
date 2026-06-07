import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field

from app.shared.enums import JobSource, JobStatus


class JobIngestRequest(BaseModel):
    url: str | None = None
    raw_text: str | None = None


class ParsedJD(BaseModel):
    title: str | None = None
    company: str | None = None
    location: str | None = None
    seniority: str | None = None
    salary_range: str | None = None
    role_type: str | None = None
    required_skills: list[str] = Field(default_factory=list)
    preferred_skills: list[str] = Field(default_factory=list)
    responsibilities: list[str] = Field(default_factory=list)


class JobResponse(BaseModel):
    id: uuid.UUID
    url: str | None
    raw_text: str
    parsed_jd: dict[str, Any] | None
    status: JobStatus
    source: JobSource
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class JobListResponse(BaseModel):
    items: list[JobResponse]
    total: int
