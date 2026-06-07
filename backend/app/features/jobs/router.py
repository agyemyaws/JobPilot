import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import AuthUser, get_current_user
from app.database import AsyncSessionLocal, get_db
from app.features.jobs import schemas, service

router = APIRouter()


async def _run_pipeline(job_id: uuid.UUID) -> None:
    async with AsyncSessionLocal() as db:
        await service.run_ingest_pipeline(db, job_id)


@router.post("/ingest", response_model=schemas.JobResponse, status_code=status.HTTP_201_CREATED)
async def ingest_job(
    body: schemas.JobIngestRequest,
    background_tasks: BackgroundTasks,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        job = await service.create_job_from_ingest(db, user, body)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    background_tasks.add_task(_run_pipeline, job.id)
    return job


@router.get("", response_model=schemas.JobListResponse)
async def list_jobs(
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    items, total = await service.list_jobs(db, user)
    return schemas.JobListResponse(
        items=[schemas.JobResponse.model_validate(j) for j in items],
        total=total,
    )


@router.get("/{job_id}", response_model=schemas.JobResponse)
async def get_job(
    job_id: uuid.UUID,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    job = await service.get_job(db, user, job_id)
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job not found")
    return job


@router.post("/{job_id}/score")
async def score_job(
    job_id: uuid.UUID,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        return await service.score_job(db, user, job_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
