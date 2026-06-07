import asyncio
import json
import logging
import uuid

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.core.security import AuthUser
from app.features.jobs.models import Job
from app.features.jobs.pipeline.extractor import extract_main_text
from app.features.jobs.pipeline.fetcher import fetch_url_content
from app.features.jobs.pipeline.parser import parse_jd_text
from app.features.jobs.schemas import JobIngestRequest
from app.features.profile.service import retrieve_top_chunks
from app.llm.embeddings import embed_text_async
from app.llm.prompts.content_generator import FIT_SCORE_SYSTEM
from app.llm.router import llm_router
from app.shared.enums import JobSource, JobStatus, TaskType
from app.shared.utils import embedding_to_list, has_embedding

logger = logging.getLogger(__name__)

async def create_job_from_ingest(db: AsyncSession, user: AuthUser, body: JobIngestRequest) -> Job:
    if not body.url and not body.raw_text:
        raise ValueError("Either url or raw_text is required")

    settings = get_settings()
    if not settings.groq_api_key:
        raise ValueError(
            "GROQ_API_KEY is required to parse jobs. Add it to backend/.env and restart the server."
        )

    raw_text = body.raw_text or ""
    source = JobSource.PASTE
    url = body.url

    if url:
        source = JobSource.URL
        try:
            fetched = await fetch_url_content(url)
        except ValueError:
            raise
        except Exception as exc:
            raise ValueError(
                "Could not fetch job URL. Try pasting the description instead."
            ) from exc
        raw_text = extract_main_text(fetched)
        if not raw_text.strip():
            raise ValueError("Could not extract text from job URL. Try pasting the description instead.")

    job = Job(
        user_id=user.user_id,
        url=url,
        raw_text=raw_text,
        status=JobStatus.PENDING.value,
        source=source.value,
    )
    db.add(job)
    await db.commit()
    await db.refresh(job)
    return job


async def run_ingest_pipeline(db: AsyncSession, job_id: uuid.UUID) -> None:
    result = await db.execute(select(Job).where(Job.id == job_id))
    job = result.scalar_one_or_none()
    if not job:
        return

    job.status = JobStatus.PROCESSING.value
    await db.commit()

    try:
        parsed = await asyncio.to_thread(parse_jd_text, job.raw_text)
        job.parsed_jd = parsed
        job.status = JobStatus.PARSED.value
        try:
            embed_input = json.dumps(parsed)
            job.embedding = await embed_text_async(embed_input)
        except Exception as embed_exc:
            logger.warning("Job embedding skipped for %s: %s", job_id, embed_exc)
    except Exception as exc:
        job.status = JobStatus.FAILED.value
        logger.exception("Job ingest pipeline failed for %s: %s", job_id, exc)
    finally:
        await db.commit()


async def list_jobs(db: AsyncSession, user: AuthUser) -> tuple[list[Job], int]:
    count_result = await db.execute(
        select(func.count()).select_from(Job).where(Job.user_id == user.user_id)
    )
    total = count_result.scalar_one()
    result = await db.execute(
        select(Job).where(Job.user_id == user.user_id).order_by(Job.created_at.desc())
    )
    return list(result.scalars().all()), total


async def get_job(db: AsyncSession, user: AuthUser, job_id: uuid.UUID) -> Job | None:
    result = await db.execute(
        select(Job).where(Job.id == job_id, Job.user_id == user.user_id)
    )
    return result.scalar_one_or_none()


async def score_job(db: AsyncSession, user: AuthUser, job_id: uuid.UUID) -> dict:
    job = await get_job(db, user, job_id)
    if not job or not has_embedding(job.embedding) or not job.parsed_jd:
        raise ValueError("Job not ready for scoring")

    chunks = await retrieve_top_chunks(
        db, user.user_id, embedding_to_list(job.embedding)
    )
    context = "\n\n".join(c.content for c in chunks)
    prompt = f"Job:\n{json.dumps(job.parsed_jd)}\n\nCandidate chunks:\n{context}"
    raw = llm_router.complete(TaskType.CONTENT_GENERATE, FIT_SCORE_SYSTEM, prompt, json_mode=True)
    return llm_router.parse_json_response(raw)
