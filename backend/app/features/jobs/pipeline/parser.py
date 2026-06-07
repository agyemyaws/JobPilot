from typing import Any

from app.features.jobs.pipeline.content_utils import normalize_parsed_jd, prepare_jd_text
from app.llm.prompts.jd_parser import JD_PARSE_SYSTEM, build_jd_parse_user_message
from app.llm.router import llm_router
from app.shared.enums import TaskType


def parse_jd_text(raw_text: str) -> dict[str, Any]:
    if not raw_text.strip():
        raise ValueError("Job description text is empty")

    prepared = prepare_jd_text(raw_text)
    if len(prepared.strip()) < 80:
        raise ValueError("Job description text is too short to parse")

    user_message = build_jd_parse_user_message(prepared)
    result = llm_router.complete(
        TaskType.JD_PARSE,
        JD_PARSE_SYSTEM,
        user_message,
        json_mode=True,
    )
    parsed = llm_router.parse_json_response(result)
    return normalize_parsed_jd(parsed)
