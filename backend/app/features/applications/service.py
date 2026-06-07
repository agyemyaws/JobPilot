import json
import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import AuthUser
from app.features.applications.models import Application, GeneratedContent
from app.features.applications.schemas import (
    ApplicationCreate,
    ApplicationUpdate,
    GenerateContentRequest,
)
from app.features.jobs.models import Job
from app.features.jobs.service import score_job
from app.features.profile.service import retrieve_top_chunks
from app.llm.prompts.content_generator import CONTENT_SYSTEM
from app.llm.router import llm_router
from app.shared.constants import PROMPT_VERSION
from app.shared.enums import ApplicationStatus, ContentType, TaskType
from app.shared.utils import embedding_to_list, has_embedding


async def create_application(db: AsyncSession, user: AuthUser, body: ApplicationCreate) -> Application:
    job_result = await db.execute(
        select(Job).where(Job.id == body.job_id, Job.user_id == user.user_id)
    )
    if not job_result.scalar_one_or_none():
        raise ValueError("Job not found")

    app = Application(
        user_id=user.user_id,
        job_id=body.job_id,
        notes=body.notes,
        status=ApplicationStatus.SAVED.value,
    )
    db.add(app)
    await db.commit()
    await db.refresh(app)
    return app


async def list_applications(db: AsyncSession, user: AuthUser) -> list[Application]:
    result = await db.execute(
        select(Application)
        .where(Application.user_id == user.user_id)
        .order_by(Application.created_at.desc())
    )
    return list(result.scalars().all())


async def get_application(db: AsyncSession, user: AuthUser, app_id: uuid.UUID) -> Application | None:
    result = await db.execute(
        select(Application).where(Application.id == app_id, Application.user_id == user.user_id)
    )
    return result.scalar_one_or_none()


async def update_application(
    db: AsyncSession, user: AuthUser, app_id: uuid.UUID, body: ApplicationUpdate
) -> Application | None:
    app = await get_application(db, user, app_id)
    if not app:
        return None

    data = body.model_dump(exclude_unset=True)
    if "status" in data and data["status"] is not None:
        app.status = data["status"].value if hasattr(data["status"], "value") else data["status"]
        if app.status == ApplicationStatus.APPLIED.value and not app.applied_at:
            app.applied_at = datetime.now(UTC)
    if "notes" in data:
        app.notes = data["notes"]
    if "fit_score" in data:
        app.fit_score = data["fit_score"]

    await db.commit()
    await db.refresh(app)
    return app


async def _generate_content_text(
    db: AsyncSession, user: AuthUser, app: Application, content_type: ContentType, question: str | None
) -> str:
    job_result = await db.execute(select(Job).where(Job.id == app.job_id))
    job = job_result.scalar_one()
    if not has_embedding(job.embedding) or not job.parsed_jd:
        raise ValueError("Job must be parsed before generating content")

    chunks = await retrieve_top_chunks(
        db, user.user_id, embedding_to_list(job.embedding)
    )
    context = "\n\n".join(c.content for c in chunks)
    task = (
        f"Generate {content_type.value} for this application."
        + (f" Question: {question}" if question else "")
        + f"\n\nJob:\n{json.dumps(job.parsed_jd)}\n\nProfile:\n{context}"
    )
    return llm_router.complete(TaskType.CONTENT_GENERATE, CONTENT_SYSTEM, task)


async def generate_content(
    db: AsyncSession, user: AuthUser, app_id: uuid.UUID, body: GenerateContentRequest
) -> GeneratedContent:
    app = await get_application(db, user, app_id)
    if not app:
        raise ValueError("Application not found")

    text = await _generate_content_text(db, user, app, body.content_type, body.question)
    record = GeneratedContent(
        application_id=app.id,
        content_type=body.content_type.value,
        content=text,
        prompt_version=PROMPT_VERSION,
    )
    db.add(record)
    await db.commit()
    await db.refresh(record)
    return record


async def list_generated_content(db: AsyncSession, user: AuthUser, app_id: uuid.UUID) -> list[GeneratedContent]:
    app = await get_application(db, user, app_id)
    if not app:
        return []
    result = await db.execute(
        select(GeneratedContent)
        .where(GeneratedContent.application_id == app_id)
        .order_by(GeneratedContent.created_at.desc())
    )
    return list(result.scalars().all())


async def score_and_store(db: AsyncSession, user: AuthUser, app_id: uuid.UUID) -> Application:
    app = await get_application(db, user, app_id)
    if not app:
        raise ValueError("Application not found")
    fit = await score_job(db, user, app.job_id)
    app.fit_score = fit
    await db.commit()
    await db.refresh(app)

    for content_type in (ContentType.CV, ContentType.COVER_LETTER):
        await generate_content(
            db,
            user,
            app_id,
            GenerateContentRequest(content_type=content_type),
        )
    return app
