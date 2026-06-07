from enum import StrEnum


class ChunkType(StrEnum):
    EXPERIENCE = "experience"
    PROJECT = "project"
    SKILL = "skill"
    ACHIEVEMENT = "achievement"
    EDUCATION = "education"
    PERSONAL = "personal"


class JobStatus(StrEnum):
    PENDING = "pending"
    PROCESSING = "processing"
    PARSED = "parsed"
    FAILED = "failed"


class JobSource(StrEnum):
    URL = "url"
    PASTE = "paste"


class ApplicationStatus(StrEnum):
    SAVED = "saved"
    APPLIED = "applied"
    RESPONDED = "responded"
    INTERVIEW = "interview"
    ASSESSMENT = "assessment"
    OFFER = "offer"
    REJECTED = "rejected"
    WITHDRAWN = "withdrawn"


class ContentType(StrEnum):
    CV = "cv"
    COVER_LETTER = "cover_letter"
    WHY_ROLE = "why_role"
    STAR_ANSWER = "star_answer"
    SUMMARY = "summary"
    CUSTOM = "custom"


class TaskType(StrEnum):
    JD_PARSE = "jd_parse"
    PROFILE_CHUNK = "profile_chunk"
    CONTENT_GENERATE = "content_generate"
    CONTENT_HIGH_QUAL = "content_high_qual"
    EMBED = "embed"
