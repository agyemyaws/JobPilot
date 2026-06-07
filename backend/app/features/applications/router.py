import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import AuthUser, get_current_user
from app.database import get_db
from app.features.applications import schemas, service

router = APIRouter()


@router.post("", response_model=schemas.ApplicationResponse, status_code=status.HTTP_201_CREATED)
async def create_application(
    body: schemas.ApplicationCreate,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        app = await service.create_application(db, user, body)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    return app


@router.get("", response_model=list[schemas.ApplicationResponse])
async def list_applications(
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    apps = await service.list_applications(db, user)
    return [schemas.ApplicationResponse.model_validate(a) for a in apps]


@router.get("/{application_id}", response_model=schemas.ApplicationResponse)
async def get_application(
    application_id: uuid.UUID,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    app = await service.get_application(db, user, application_id)
    if not app:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found")
    return app


@router.patch("/{application_id}", response_model=schemas.ApplicationResponse)
async def update_application(
    application_id: uuid.UUID,
    body: schemas.ApplicationUpdate,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    app = await service.update_application(db, user, application_id, body)
    if not app:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found")
    return app


@router.post("/{application_id}/generate", response_model=schemas.GeneratedContentResponse)
async def generate_content(
    application_id: uuid.UUID,
    body: schemas.GenerateContentRequest,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    try:
        record = await service.generate_content(db, user, application_id, body)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    return record


@router.get("/{application_id}/content", response_model=list[schemas.GeneratedContentResponse])
async def list_content(
    application_id: uuid.UUID,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    app = await service.get_application(db, user, application_id)
    if not app:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found")
    records = await service.list_generated_content(db, user, application_id)
    return [schemas.GeneratedContentResponse.model_validate(r) for r in records]
