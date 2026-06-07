import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel

from app.shared.enums import ApplicationStatus, ContentType


class ApplicationCreate(BaseModel):
    job_id: uuid.UUID
    notes: str | None = None


class ApplicationUpdate(BaseModel):
    status: ApplicationStatus | None = None
    notes: str | None = None
    fit_score: dict[str, Any] | None = None


class ApplicationResponse(BaseModel):
    id: uuid.UUID
    job_id: uuid.UUID
    status: ApplicationStatus
    fit_score: dict[str, Any] | None
    notes: str | None
    applied_at: datetime | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class GenerateContentRequest(BaseModel):
    content_type: ContentType
    question: str | None = None


class GeneratedContentResponse(BaseModel):
    id: uuid.UUID
    application_id: uuid.UUID
    content_type: ContentType
    content: str
    prompt_version: str
    created_at: datetime

    model_config = {"from_attributes": True}
