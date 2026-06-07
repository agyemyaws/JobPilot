import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import AuthUser, get_current_user
from app.database import get_db
from app.features.profile import schemas, service

router = APIRouter()


@router.get("", response_model=schemas.ProfileResponse)
async def get_profile(
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    profile = await service.get_profile(db, user)
    if not profile:
        return schemas.ProfileResponse()
    return schemas.ProfileResponse.model_validate(profile)


@router.post("/personal", response_model=schemas.ProfileRecordResponse)
async def save_personal(
    body: schemas.PersonalInput,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    profile = await service.save_personal(db, user, body.model_dump(exclude_unset=True))
    return schemas.ProfileRecordResponse(id=profile.id)


@router.post("/experience", response_model=schemas.ProfileRecordResponse)
async def save_experience(
    body: schemas.ExperienceInput,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    exp = await service.save_experience(db, user, body.model_dump())
    return schemas.ProfileRecordResponse(id=exp.id)


@router.patch("/experience/{exp_id}", response_model=schemas.ProfileRecordResponse)
async def update_experience(
    exp_id: uuid.UUID,
    body: schemas.ExperienceInput,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    exp = await service.update_experience(db, user, exp_id, body.model_dump())
    if not exp:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Experience not found")
    return schemas.ProfileRecordResponse(id=exp.id)


@router.delete("/experience/{exp_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_experience(
    exp_id: uuid.UUID,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    deleted = await service.delete_experience(db, user, exp_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Experience not found")


@router.post("/project", response_model=schemas.ProfileRecordResponse)
async def save_project(
    body: schemas.ProjectInput,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    project = await service.save_project(db, user, body.model_dump())
    return schemas.ProfileRecordResponse(id=project.id)


@router.patch("/project/{project_id}", response_model=schemas.ProfileRecordResponse)
async def update_project(
    project_id: uuid.UUID,
    body: schemas.ProjectInput,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    project = await service.update_project(db, user, project_id, body.model_dump())
    if not project:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")
    return schemas.ProfileRecordResponse(id=project.id)


@router.delete("/project/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_project(
    project_id: uuid.UUID,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    deleted = await service.delete_project(db, user, project_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")


@router.post("/skills", response_model=schemas.ProfileRecordResponse)
async def save_skills(
    body: schemas.SkillsInput,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    row = await service.save_skills(db, user, body.model_dump())
    return schemas.ProfileRecordResponse(id=row.id)


@router.patch("/skills/{skill_id}", response_model=schemas.ProfileRecordResponse)
async def update_skills(
    skill_id: uuid.UUID,
    body: schemas.SkillsInput,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    row = await service.update_skills(db, user, skill_id, body.model_dump())
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Skills not found")
    return schemas.ProfileRecordResponse(id=row.id)


@router.delete("/skills/{skill_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_skills(
    skill_id: uuid.UUID,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    deleted = await service.delete_skills(db, user, skill_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Skills not found")


@router.post("/achievement", response_model=schemas.ProfileRecordResponse)
async def save_achievement(
    body: schemas.AchievementInput,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    ach = await service.save_achievement(db, user, body.model_dump())
    return schemas.ProfileRecordResponse(id=ach.id)


@router.patch("/achievement/{achievement_id}", response_model=schemas.ProfileRecordResponse)
async def update_achievement(
    achievement_id: uuid.UUID,
    body: schemas.AchievementInput,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    ach = await service.update_achievement(db, user, achievement_id, body.model_dump())
    if not ach:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Achievement not found")
    return schemas.ProfileRecordResponse(id=ach.id)


@router.delete("/achievement/{achievement_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_achievement(
    achievement_id: uuid.UUID,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    deleted = await service.delete_achievement(db, user, achievement_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Achievement not found")


@router.post("/education", response_model=schemas.ProfileRecordResponse)
async def save_education(
    body: schemas.EducationInput,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    edu = await service.save_education(db, user, body.model_dump())
    return schemas.ProfileRecordResponse(id=edu.id)


@router.patch("/education/{education_id}", response_model=schemas.ProfileRecordResponse)
async def update_education(
    education_id: uuid.UUID,
    body: schemas.EducationInput,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    edu = await service.update_education(db, user, education_id, body.model_dump())
    if not edu:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Education not found")
    return schemas.ProfileRecordResponse(id=edu.id)


@router.delete("/education/{education_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_education(
    education_id: uuid.UUID,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    deleted = await service.delete_education(db, user, education_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Education not found")


@router.get("/chunks", response_model=list[schemas.ProfileChunkResponse])
async def list_chunks(
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    chunks = await service.list_chunks(db, user)
    return [
        schemas.ProfileChunkResponse(
            id=c.id,
            source_type=c.source_type,
            source_id=c.source_id,
            content=c.content,
            metadata=c.chunk_metadata,
            created_at=c.created_at,
        )
        for c in chunks
    ]


@router.delete("/chunks/{chunk_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_chunk(
    chunk_id: uuid.UUID,
    user: AuthUser = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    deleted = await service.delete_chunk(db, user, chunk_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chunk not found")
