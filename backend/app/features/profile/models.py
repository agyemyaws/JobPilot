import uuid
from typing import Any

from pgvector.sqlalchemy import Vector
from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.shared.constants import EMBEDDING_DIM
from app.shared.db_mixins import TimestampMixin, UUIDPrimaryKeyMixin


class Profile(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "profiles"

    user_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), index=True, unique=True)
    full_name: Mapped[str | None] = mapped_column(String(255))
    current_title: Mapped[str | None] = mapped_column(String(255))
    location: Mapped[str | None] = mapped_column(String(255))
    summary: Mapped[str | None] = mapped_column(Text)
    linkedin_url: Mapped[str | None] = mapped_column(String(500))
    github_url: Mapped[str | None] = mapped_column(String(500))

    experiences: Mapped[list["ProfileExperience"]] = relationship(
        back_populates="profile", cascade="all, delete-orphan"
    )
    projects: Mapped[list["ProfileProject"]] = relationship(
        back_populates="profile", cascade="all, delete-orphan"
    )
    skills: Mapped[list["ProfileSkill"]] = relationship(
        back_populates="profile", cascade="all, delete-orphan"
    )
    achievements: Mapped[list["ProfileAchievement"]] = relationship(
        back_populates="profile", cascade="all, delete-orphan"
    )
    education: Mapped[list["ProfileEducation"]] = relationship(
        back_populates="profile", cascade="all, delete-orphan"
    )
    chunks: Mapped[list["ProfileChunk"]] = relationship(
        back_populates="profile", cascade="all, delete-orphan"
    )


class ProfileExperience(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "profile_experiences"

    profile_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"))
    user_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), index=True)
    title: Mapped[str] = mapped_column(String(255))
    company: Mapped[str] = mapped_column(String(255))
    start_date: Mapped[str] = mapped_column(String(20))
    end_date: Mapped[str | None] = mapped_column(String(20))
    achievements: Mapped[list[Any]] = mapped_column(JSONB, default=list)
    tech_stack: Mapped[list[Any]] = mapped_column(JSONB, default=list)

    profile: Mapped["Profile"] = relationship(back_populates="experiences")


class ProfileProject(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "profile_projects"

    profile_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"))
    user_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), index=True)
    name: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(255))
    description: Mapped[str] = mapped_column(Text)
    tech_stack: Mapped[list[Any]] = mapped_column(JSONB, default=list)
    metric: Mapped[str | None] = mapped_column(Text)

    profile: Mapped["Profile"] = relationship(back_populates="projects")


class ProfileSkill(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "profile_skills"

    profile_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"))
    user_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), index=True)
    category: Mapped[str] = mapped_column(String(100))
    skills: Mapped[list[Any]] = mapped_column(JSONB, default=list)

    profile: Mapped["Profile"] = relationship(back_populates="skills")


class ProfileAchievement(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "profile_achievements"

    profile_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"))
    user_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), index=True)
    title: Mapped[str] = mapped_column(String(255))
    context: Mapped[str] = mapped_column(String(255))
    description: Mapped[str] = mapped_column(Text)
    metric: Mapped[str] = mapped_column(Text)
    skills_demonstrated: Mapped[list[Any]] = mapped_column(JSONB, default=list)

    profile: Mapped["Profile"] = relationship(back_populates="achievements")


class ProfileEducation(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "profile_education"

    profile_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"))
    user_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), index=True)
    degree: Mapped[str] = mapped_column(String(255))
    institution: Mapped[str] = mapped_column(String(255))
    grade: Mapped[str | None] = mapped_column(String(100))
    start_date: Mapped[str] = mapped_column(String(20))
    end_date: Mapped[str | None] = mapped_column(String(20))
    description: Mapped[str | None] = mapped_column(Text)

    profile: Mapped["Profile"] = relationship(back_populates="education")


class ProfileChunk(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "profile_chunks"

    profile_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("profiles.id", ondelete="CASCADE"))
    user_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), index=True)
    source_type: Mapped[str] = mapped_column(String(50), index=True)
    source_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), index=True)
    content: Mapped[str] = mapped_column(Text)
    embedding: Mapped[list[float] | None] = mapped_column(Vector(EMBEDDING_DIM))
    chunk_metadata: Mapped[dict[str, Any]] = mapped_column("metadata", JSONB, default=dict)

    profile: Mapped["Profile"] = relationship(back_populates="chunks")
