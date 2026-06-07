import json
from typing import Any

from anthropic import Anthropic
from groq import Groq

from app.config import get_settings
from app.llm.embeddings import embed_text
from app.shared.enums import TaskType


class LLMRouter:
    def __init__(self) -> None:
        self.settings = get_settings()
        self._groq: Groq | None = None
        self._anthropic: Anthropic | None = None

    @property
    def groq(self) -> Groq:
        if self._groq is None:
            self._groq = Groq(api_key=self.settings.groq_api_key)
        return self._groq

    @property
    def anthropic(self) -> Anthropic:
        if self._anthropic is None:
            self._anthropic = Anthropic(api_key=self.settings.anthropic_api_key)
        return self._anthropic

    def complete(self, task: TaskType, system: str, user: str, *, json_mode: bool = False) -> str:
        settings = get_settings()
        if task in (TaskType.JD_PARSE, TaskType.PROFILE_CHUNK):
            if not settings.groq_api_key:
                raise ValueError("GROQ_API_KEY is not configured in backend .env")
            if self._groq is None or self.settings.groq_api_key != settings.groq_api_key:
                self._groq = Groq(api_key=settings.groq_api_key)
            self.settings = settings
            kwargs: dict[str, Any] = {
                "model": "llama-3.3-70b-versatile" if task == TaskType.JD_PARSE else "llama-3.1-8b-instant",
                "messages": [
                    {"role": "system", "content": system},
                    {"role": "user", "content": user},
                ],
                "temperature": 0 if task == TaskType.JD_PARSE else 0.1,
            }
            if json_mode:
                kwargs["response_format"] = {"type": "json_object"}
            response = self.groq.chat.completions.create(**kwargs)
            return response.choices[0].message.content or ""

        settings = get_settings()
        if not settings.anthropic_api_key:
            raise ValueError("ANTHROPIC_API_KEY is not configured in backend .env")
        if self._anthropic is None or self.settings.anthropic_api_key != settings.anthropic_api_key:
            self._anthropic = Anthropic(api_key=settings.anthropic_api_key)
        self.settings = settings

        model = (
            "claude-sonnet-4-20250514"
            if task == TaskType.CONTENT_HIGH_QUAL
            else "claude-3-5-haiku-latest"
        )
        response = self.anthropic.messages.create(
            model=model,
            max_tokens=4096,
            system=system,
            messages=[{"role": "user", "content": user}],
        )
        blocks = response.content
        return "".join(block.text for block in blocks if block.type == "text")

    def embed(self, text: str) -> list[float]:
        return embed_text(text)

    def parse_json_response(self, raw: str) -> dict[str, Any]:
        text = raw.strip()
        if text.startswith("```"):
            text = text.split("\n", 1)[-1].rsplit("```", 1)[0].strip()
        return json.loads(text)


llm_router = LLMRouter()
