import re
from typing import Any
from urllib.parse import urlparse


def has_embedding(embedding: Any) -> bool:
    """True when an embedding exists (avoid truthiness on numpy/pgvector arrays)."""
    return embedding is not None


def embedding_to_list(embedding: Any) -> list[float]:
    if embedding is None:
        raise ValueError("embedding is required")
    if hasattr(embedding, "tolist"):
        return [float(x) for x in embedding.tolist()]
    return [float(x) for x in embedding]

def clean_text(text: str) -> str:
    """Clean and normalize text"""
    if not text:
        return ""
    
    # Remove extra whitespace
    text = re.sub(r'\s+', ' ', text.strip())
    return text


def extract_domain(url: str) -> str | None:
    """Extract domain from URL"""
    try:
        parsed = urlparse(url)
        return parsed.netloc
    except Exception:
        return None


def validate_email(email: str) -> bool:
    """Validate email format"""
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return re.match(pattern, email) is not None


def format_job_title(title: str) -> str:
    """Format job title for consistency"""
    if not title:
        return ""
    
    # Convert to title case and clean
    title = title.strip()
    # Remove common prefixes/suffixes and normalize
    title = re.sub(r'\b(jr|sr|ii|iii|iv)\b', lambda m: m.group(1).upper(), title, flags=re.IGNORECASE)
    return title


def extract_skills_from_text(text: str, common_skills: list[str]) -> list[str]:
    """Extract skills from text based on common skills list"""
    if not text or not common_skills:
        return []
    
    text_lower = text.lower()
    found_skills = []
    
    for skill in common_skills:
        if skill.lower() in text_lower:
            found_skills.append(skill)
    
    return list(set(found_skills))  # Remove duplicates
