import os

# Skip heavy model download during pytest
os.environ.setdefault("SKIP_EMBED_PRELOAD", "1")
os.environ.setdefault(
    "DATABASE_URL",
    "postgresql+asyncpg://postgres:postgres@localhost:5432/postgres",
)
os.environ.setdefault("SUPABASE_URL", "https://example.supabase.co")

import uuid
from collections.abc import AsyncGenerator

import pytest
from httpx import ASGITransport, AsyncClient

from app.core.security import AuthUser, get_current_user
from app.main import app


@pytest.fixture
def test_user_id() -> uuid.UUID:
    return uuid.UUID("00000000-0000-0000-0000-000000000001")


@pytest.fixture
def auth_user(test_user_id: uuid.UUID) -> AuthUser:
    return AuthUser(user_id=test_user_id, email="test@example.com")


@pytest.fixture
async def client(auth_user: AuthUser) -> AsyncGenerator[AsyncClient, None]:
    app.dependency_overrides[get_current_user] = lambda: auth_user
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    app.dependency_overrides.clear()
