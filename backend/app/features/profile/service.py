import uuid
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.security import AuthUser
from app.features.profile.models import (
    Profile,
    ProfileAchievement,
    ProfileChunk,
    ProfileEducation,
    ProfileExperience,
    ProfileProject,
    ProfileSkill,
)
from app.llm.embeddings import embed_text_async
from app.shared.enums import ChunkType


async def _get_profile(db: AsyncSession, user: AuthUser) -> Profile | None:
    result = await db.execute(
        select(Profile)
        .where(Profile.user_id == user.user_id)
        .options(
            selectinload(Profile.experiences),
            selectinload(Profile.projects),
            selectinload(Profile.skills),
            selectinload(Profile.achievements),
            selectinload(Profile.education),
        )
    )
    return result.scalar_one_or_none()


async def get_profile(db: AsyncSession, user: AuthUser) -> Profile | None:
    return await _get_profile(db, user)


async def get_or_create_profile(db: AsyncSession, user: AuthUser) -> Profile:
    profile = await _get_profile(db, user)
    if profile:
        return profile
    profile = Profile(user_id=user.user_id)
    db.add(profile)
    await db.flush()
    return profile


async def _delete_chunks_for_source(
    db: AsyncSession,
    profile_id: uuid.UUID,
    source_type: ChunkType,
    source_id: uuid.UUID,
) -> None:
    await db.execute(
        delete(ProfileChunk).where(
            ProfileChunk.profile_id == profile_id,
            ProfileChunk.source_type == source_type.value,
            ProfileChunk.source_id == source_id,
        )
    )


async def _upsert_chunk(
    db: AsyncSession,
    profile: Profile,
    user_id: uuid.UUID,
    source_type: ChunkType,
    source_id: uuid.UUID,
    content: str,
    metadata: dict[str, Any],
) -> None:
    await _delete_chunks_for_source(db, profile.id, source_type, source_id)
    embedding = await embed_text_async(content)
    chunk = ProfileChunk(
        profile_id=profile.id,
        user_id=user_id,
        source_type=source_type.value,
        source_id=source_id,
        content=content,
        embedding=embedding,
        chunk_metadata=metadata,
    )
    db.add(chunk)


def _build_experience_text(exp: ProfileExperience) -> str:
    achievements = "; ".join(exp.achievements or [])
    tech = ", ".join(exp.tech_stack or [])
    dates = f"{exp.start_date} – {exp.end_date or 'present'}"
    return f"{exp.title} at {exp.company} ({dates}). Achievements: {achievements}. Tech: {tech}"


def _build_project_text(project: ProfileProject) -> str:
    content = f"{project.name} ({project.role}): {project.description}. Tech: {', '.join(project.tech_stack or [])}"
    if project.metric:
        content += f" Outcome: {project.metric}"
    return content


def _build_education_text(edu: ProfileEducation) -> str:
    content = f"{edu.degree} at {edu.institution} ({edu.start_date} – {edu.end_date or 'present'})"
    if edu.description:
        content += f". {edu.description}"
    return content


async def _get_owned_row[T](
    db: AsyncSession,
    model: type[T],
    profile_id: uuid.UUID,
    row_id: uuid.UUID,
) -> T | None:
    result = await db.execute(
        select(model).where(
            model.id == row_id,
            model.profile_id == profile_id,
        )
    )
    return result.scalar_one_or_none()


async def save_personal(db: AsyncSession, user: AuthUser, data: dict[str, Any]) -> Profile:
    profile = await get_or_create_profile(db, user)
    for key, value in data.items():
        if hasattr(profile, key):
            setattr(profile, key, value)
    await db.flush()
    if profile.summary or profile.current_title:
        content = f"{profile.current_title or ''}. {profile.summary or ''}".strip()
        await _upsert_chunk(
            db,
            profile,
            user.user_id,
            ChunkType.PERSONAL,
            profile.id,
            content,
            {"title": profile.current_title, "location": profile.location},
        )
    else:
        await _delete_chunks_for_source(db, profile.id, ChunkType.PERSONAL, profile.id)
    await db.commit()
    await db.refresh(profile)
    return profile


async def save_experience(db: AsyncSession, user: AuthUser, data: dict[str, Any]) -> ProfileExperience:
    profile = await get_or_create_profile(db, user)
    exp = ProfileExperience(profile_id=profile.id, user_id=user.user_id, **data)
    db.add(exp)
    await db.flush()
    await _upsert_chunk(
        db,
        profile,
        user.user_id,
        ChunkType.EXPERIENCE,
        exp.id,
        _build_experience_text(exp),
        {
            "company": exp.company,
            "title": exp.title,
            "tech_stack": exp.tech_stack,
            "date_range": f"{exp.start_date} – {exp.end_date or 'present'}",
        },
    )
    await db.commit()
    await db.refresh(exp)
    return exp


async def update_experience(
    db: AsyncSession, user: AuthUser, exp_id: uuid.UUID, data: dict[str, Any]
) -> ProfileExperience | None:
    profile = await get_or_create_profile(db, user)
    exp = await _get_owned_row(db, ProfileExperience, profile.id, exp_id)
    if not exp:
        return None
    for key, value in data.items():
        setattr(exp, key, value)
    await db.flush()
    await _upsert_chunk(
        db,
        profile,
        user.user_id,
        ChunkType.EXPERIENCE,
        exp.id,
        _build_experience_text(exp),
        {
            "company": exp.company,
            "title": exp.title,
            "tech_stack": exp.tech_stack,
            "date_range": f"{exp.start_date} – {exp.end_date or 'present'}",
        },
    )
    await db.commit()
    await db.refresh(exp)
    return exp


async def delete_experience(db: AsyncSession, user: AuthUser, exp_id: uuid.UUID) -> bool:
    profile = await get_or_create_profile(db, user)
    exp = await _get_owned_row(db, ProfileExperience, profile.id, exp_id)
    if not exp:
        return False
    await _delete_chunks_for_source(db, profile.id, ChunkType.EXPERIENCE, exp.id)
    await db.delete(exp)
    await db.commit()
    return True


async def save_project(db: AsyncSession, user: AuthUser, data: dict[str, Any]) -> ProfileProject:
    profile = await get_or_create_profile(db, user)
    project = ProfileProject(profile_id=profile.id, user_id=user.user_id, **data)
    db.add(project)
    await db.flush()
    await _upsert_chunk(
        db,
        profile,
        user.user_id,
        ChunkType.PROJECT,
        project.id,
        _build_project_text(project),
        {"name": project.name, "metric": project.metric, "tech_stack": project.tech_stack},
    )
    await db.commit()
    await db.refresh(project)
    return project


async def update_project(
    db: AsyncSession, user: AuthUser, project_id: uuid.UUID, data: dict[str, Any]
) -> ProfileProject | None:
    profile = await get_or_create_profile(db, user)
    project = await _get_owned_row(db, ProfileProject, profile.id, project_id)
    if not project:
        return None
    for key, value in data.items():
        setattr(project, key, value)
    await db.flush()
    await _upsert_chunk(
        db,
        profile,
        user.user_id,
        ChunkType.PROJECT,
        project.id,
        _build_project_text(project),
        {"name": project.name, "metric": project.metric, "tech_stack": project.tech_stack},
    )
    await db.commit()
    await db.refresh(project)
    return project


async def delete_project(db: AsyncSession, user: AuthUser, project_id: uuid.UUID) -> bool:
    profile = await get_or_create_profile(db, user)
    project = await _get_owned_row(db, ProfileProject, profile.id, project_id)
    if not project:
        return False
    await _delete_chunks_for_source(db, profile.id, ChunkType.PROJECT, project.id)
    await db.delete(project)
    await db.commit()
    return True


async def save_skills(db: AsyncSession, user: AuthUser, data: dict[str, Any]) -> ProfileSkill:
    profile = await get_or_create_profile(db, user)
    skill_row = ProfileSkill(profile_id=profile.id, user_id=user.user_id, **data)
    db.add(skill_row)
    await db.flush()
    content = f"{skill_row.category}: {', '.join(skill_row.skills or [])}"
    await _upsert_chunk(
        db,
        profile,
        user.user_id,
        ChunkType.SKILL,
        skill_row.id,
        content,
        {"category": skill_row.category, "skills": skill_row.skills},
    )
    await db.commit()
    await db.refresh(skill_row)
    return skill_row


async def update_skills(
    db: AsyncSession, user: AuthUser, skill_id: uuid.UUID, data: dict[str, Any]
) -> ProfileSkill | None:
    profile = await get_or_create_profile(db, user)
    skill_row = await _get_owned_row(db, ProfileSkill, profile.id, skill_id)
    if not skill_row:
        return None
    for key, value in data.items():
        setattr(skill_row, key, value)
    await db.flush()
    content = f"{skill_row.category}: {', '.join(skill_row.skills or [])}"
    await _upsert_chunk(
        db,
        profile,
        user.user_id,
        ChunkType.SKILL,
        skill_row.id,
        content,
        {"category": skill_row.category, "skills": skill_row.skills},
    )
    await db.commit()
    await db.refresh(skill_row)
    return skill_row


async def delete_skills(db: AsyncSession, user: AuthUser, skill_id: uuid.UUID) -> bool:
    profile = await get_or_create_profile(db, user)
    skill_row = await _get_owned_row(db, ProfileSkill, profile.id, skill_id)
    if not skill_row:
        return False
    await _delete_chunks_for_source(db, profile.id, ChunkType.SKILL, skill_row.id)
    await db.delete(skill_row)
    await db.commit()
    return True


async def save_achievement(db: AsyncSession, user: AuthUser, data: dict[str, Any]) -> ProfileAchievement:
    profile = await get_or_create_profile(db, user)
    ach = ProfileAchievement(profile_id=profile.id, user_id=user.user_id, **data)
    db.add(ach)
    await db.flush()
    content = f"{ach.title} ({ach.context}): {ach.description}. {ach.metric}"
    await _upsert_chunk(
        db,
        profile,
        user.user_id,
        ChunkType.ACHIEVEMENT,
        ach.id,
        content,
        {"title": ach.title, "context": ach.context, "metric": ach.metric},
    )
    await db.commit()
    await db.refresh(ach)
    return ach


async def update_achievement(
    db: AsyncSession, user: AuthUser, achievement_id: uuid.UUID, data: dict[str, Any]
) -> ProfileAchievement | None:
    profile = await get_or_create_profile(db, user)
    ach = await _get_owned_row(db, ProfileAchievement, profile.id, achievement_id)
    if not ach:
        return None
    for key, value in data.items():
        setattr(ach, key, value)
    await db.flush()
    content = f"{ach.title} ({ach.context}): {ach.description}. {ach.metric}"
    await _upsert_chunk(
        db,
        profile,
        user.user_id,
        ChunkType.ACHIEVEMENT,
        ach.id,
        content,
        {"title": ach.title, "context": ach.context, "metric": ach.metric},
    )
    await db.commit()
    await db.refresh(ach)
    return ach


async def delete_achievement(db: AsyncSession, user: AuthUser, achievement_id: uuid.UUID) -> bool:
    profile = await get_or_create_profile(db, user)
    ach = await _get_owned_row(db, ProfileAchievement, profile.id, achievement_id)
    if not ach:
        return False
    await _delete_chunks_for_source(db, profile.id, ChunkType.ACHIEVEMENT, ach.id)
    await db.delete(ach)
    await db.commit()
    return True


async def save_education(db: AsyncSession, user: AuthUser, data: dict[str, Any]) -> ProfileEducation:
    profile = await get_or_create_profile(db, user)
    edu = ProfileEducation(profile_id=profile.id, user_id=user.user_id, **data)
    db.add(edu)
    await db.flush()
    await _upsert_chunk(
        db,
        profile,
        user.user_id,
        ChunkType.EDUCATION,
        edu.id,
        _build_education_text(edu),
        {"degree": edu.degree, "institution": edu.institution},
    )
    await db.commit()
    await db.refresh(edu)
    return edu


async def update_education(
    db: AsyncSession, user: AuthUser, education_id: uuid.UUID, data: dict[str, Any]
) -> ProfileEducation | None:
    profile = await get_or_create_profile(db, user)
    edu = await _get_owned_row(db, ProfileEducation, profile.id, education_id)
    if not edu:
        return None
    for key, value in data.items():
        setattr(edu, key, value)
    await db.flush()
    await _upsert_chunk(
        db,
        profile,
        user.user_id,
        ChunkType.EDUCATION,
        edu.id,
        _build_education_text(edu),
        {"degree": edu.degree, "institution": edu.institution},
    )
    await db.commit()
    await db.refresh(edu)
    return edu


async def delete_education(db: AsyncSession, user: AuthUser, education_id: uuid.UUID) -> bool:
    profile = await get_or_create_profile(db, user)
    edu = await _get_owned_row(db, ProfileEducation, profile.id, education_id)
    if not edu:
        return False
    await _delete_chunks_for_source(db, profile.id, ChunkType.EDUCATION, edu.id)
    await db.delete(edu)
    await db.commit()
    return True


async def list_chunks(db: AsyncSession, user: AuthUser) -> list[ProfileChunk]:
    profile = await get_or_create_profile(db, user)
    result = await db.execute(
        select(ProfileChunk).where(ProfileChunk.profile_id == profile.id).order_by(ProfileChunk.created_at.desc())
    )
    return list(result.scalars().all())


async def delete_chunk(db: AsyncSession, user: AuthUser, chunk_id: uuid.UUID) -> bool:
    profile = await get_or_create_profile(db, user)
    result = await db.execute(
        select(ProfileChunk).where(
            ProfileChunk.id == chunk_id,
            ProfileChunk.profile_id == profile.id,
        )
    )
    chunk = result.scalar_one_or_none()
    if not chunk:
        return False
    await db.delete(chunk)
    await db.commit()
    return True


async def retrieve_top_chunks(
    db: AsyncSession, user_id: uuid.UUID, query_embedding: list[float], limit: int = 8
) -> list[ProfileChunk]:
    result = await db.execute(
        select(ProfileChunk)
        .where(ProfileChunk.user_id == user_id)
        .order_by(ProfileChunk.embedding.cosine_distance(query_embedding))
        .limit(limit)
    )
    return list(result.scalars().all())
