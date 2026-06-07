from fastapi import APIRouter, Depends

from app.core.security import AuthUser, get_current_user
from app.features.auth.schemas import AuthMeResponse

router = APIRouter()


@router.get("/me", response_model=AuthMeResponse)
async def auth_me(current_user: AuthUser = Depends(get_current_user)) -> AuthMeResponse:
    return AuthMeResponse(user_id=current_user.user_id, email=current_user.email)
