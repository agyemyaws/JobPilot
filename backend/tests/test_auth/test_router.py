import uuid

import pytest
from httpx import ASGITransport, AsyncClient

from app.core.security import AuthUser, get_current_user
from app.main import app


@pytest.mark.asyncio
async def test_auth_me():
    user_id = uuid.UUID("00000000-0000-0000-0000-000000000002")
    app.dependency_overrides[get_current_user] = lambda: AuthUser(user_id=user_id, email="me@test.com")
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        response = await client.get("/auth/me")
    app.dependency_overrides.clear()
    assert response.status_code == 200
    data = response.json()
    assert data["user_id"] == str(user_id)
    assert data["email"] == "me@test.com"
