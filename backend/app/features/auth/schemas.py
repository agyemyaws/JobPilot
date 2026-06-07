import uuid

from pydantic import BaseModel


class AuthMeResponse(BaseModel):
    user_id: uuid.UUID
    email: str | None = None
