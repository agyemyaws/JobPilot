import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import get_settings
from app.core.security import warm_jwks_cache
from app.features.applications.router import router as applications_router
from app.features.auth.router import router as auth_router
from app.features.jobs.router import router as jobs_router
from app.features.profile.router import router as profile_router
from app.llm.embeddings import preload_model

logger = logging.getLogger(__name__)
settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    warm_jwks_cache()
    if not os.getenv("SKIP_EMBED_PRELOAD"):
        logger.info("Preloading embedding model...")
        preload_model()
        logger.info("Embedding model ready.")
    yield


app = FastAPI(
    title="JobPilot API",
    description="AI-powered job application intelligence platform",
    version="0.1.0",
    debug=settings.debug,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router, prefix="/auth", tags=["auth"])
app.include_router(profile_router, prefix="/profile", tags=["profile"])
app.include_router(jobs_router, prefix="/jobs", tags=["jobs"])
app.include_router(applications_router, prefix="/applications", tags=["applications"])


@app.get("/")
async def root():
    return {
        "name": "JobPilot API",
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health")
async def health_check():
    return {"status": "healthy"}


@app.exception_handler(ValueError)
async def value_error_handler(_request, exc: ValueError):
    return JSONResponse(status_code=400, content={"detail": str(exc)})
