import logging
import uuid
from dataclasses import dataclass
from functools import lru_cache
from typing import Any

import httpx
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwk, jwt

from app.config import get_settings
from app.core.rate_limit import check_rate_limit

logger = logging.getLogger(__name__)
security = HTTPBearer()


@dataclass
class AuthUser:
    user_id: uuid.UUID
    email: str | None = None


@lru_cache
def _fetch_jwks(supabase_url: str) -> dict[str, Any]:
    base = supabase_url.rstrip("/")
    url = f"{base}/auth/v1/.well-known/jwks.json"
    response = httpx.get(url, timeout=10.0)
    response.raise_for_status()
    return response.json()


def warm_jwks_cache() -> None:
    """Preload Supabase public signing keys at startup (avoids slow first auth request)."""
    settings = get_settings()
    try:
        _fetch_jwks(settings.supabase_url)
        logger.info("JWKS public keys cached.")
    except httpx.HTTPError:
        logger.warning("Could not preload JWKS; will retry on first authenticated request.")


def _decode_with_jwks(token: str, supabase_url: str) -> dict[str, Any]:
    header = jwt.get_unverified_header(token)
    kid = header.get("kid")
    jwks = _fetch_jwks(supabase_url)
    keys = jwks.get("keys", [])
    key_data = next((k for k in keys if k.get("kid") == kid), None)
    if not key_data and keys:
        key_data = keys[0]
    if not key_data:
        raise JWTError("No matching JWK found")

    public_key = jwk.construct(key_data)
    algorithms = [key_data.get("alg") or header.get("alg") or "ES256"]
    return jwt.decode(
        token,
        public_key,
        algorithms=algorithms,
        audience="authenticated",
    )


def _decode_with_secret(token: str, secret: str) -> dict[str, Any]:
    return jwt.decode(
        token,
        secret,
        algorithms=["HS256"],
        audience="authenticated",
    )


def decode_supabase_token(token: str) -> AuthUser:
    settings = get_settings()
    payload: dict[str, Any] | None = None
    last_error: JWTError | None = None

    header = jwt.get_unverified_header(token)
    alg = header.get("alg", "HS256")

    if alg == "HS256" and settings.supabase_jwt_secret:
        try:
            payload = _decode_with_secret(token, settings.supabase_jwt_secret)
        except JWTError as exc:
            last_error = exc

    if payload is None:
        try:
            payload = _decode_with_jwks(token, settings.supabase_url)
        except JWTError as exc:
            last_error = exc
        except httpx.HTTPError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Could not fetch Supabase signing keys",
            ) from exc

    if payload is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        ) from last_error

    sub = payload.get("sub")
    if not sub:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token: missing sub",
        )
    try:
        user_id = uuid.UUID(str(sub))
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token: sub is not a UUID",
        ) from exc

    return AuthUser(user_id=user_id, email=payload.get("email"))


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> AuthUser:
    user = decode_supabase_token(credentials.credentials)
    settings = get_settings()
    check_rate_limit(
        f"user:{user.user_id}",
        limit=settings.rate_limit_per_minute,
        window_seconds=60,
    )
    return user
