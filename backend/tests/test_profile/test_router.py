import uuid
from unittest.mock import AsyncMock, patch

import pytest
from httpx import ASGITransport, AsyncClient

from app.core.security import AuthUser, get_current_user
from app.main import app


@pytest.mark.asyncio
async def test_get_profile_empty():
    user_id = uuid.UUID("00000000-0000-0000-0000-000000000003")
    app.dependency_overrides[get_current_user] = lambda: AuthUser(user_id=user_id, email="profile@test.com")
    transport = ASGITransport(app=app)
    mock_get_profile = AsyncMock(return_value=None)
    with patch("app.features.profile.router.service.get_profile", mock_get_profile):
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            response = await client.get("/profile")
    app.dependency_overrides.clear()
    assert response.status_code == 200
    data = response.json()
    assert data["id"] is None
    assert data["experiences"] == []
    assert data["education"] == []
