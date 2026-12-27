from contextlib import asynccontextmanager
from urllib.parse import urlsplit

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .auth import router as auth_router
from .config import Settings
from .db import make_session_factory
from .defaults import seed_defaults
from .models import Base
from .resources import router as resources_router


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()
    sessions = make_session_factory(settings.database_url)
    allowed_origins = settings.allowed_origins
    allowed_origin_set = set(allowed_origins)

    @asynccontextmanager
    async def lifespan(_app):
        engine = sessions.kw["bind"]
        Base.metadata.create_all(engine)
        with sessions() as db:
            seed_defaults(db)
        yield
        engine.dispose()

    app = FastAPI(title="Flams", lifespan=lifespan)
    app.state.settings = settings
    app.state.sessions = sessions

    @app.middleware("http")
    async def protect_cookie_requests(request: Request, call_next):
        origin = request.headers.get("origin")
        if request.method in {"POST", "PUT", "DELETE", "PATCH"} and origin:
            normalized_origin = origin.rstrip("/")
            if urlsplit(origin).netloc != request.headers.get("host") and normalized_origin not in allowed_origin_set:
                return JSONResponse({"detail": "İstek kaynağı doğrulanamadı."}, status_code=403)
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "geolocation=(), camera=(), microphone=()"
        if settings.cookie_secure:
            response.headers["Strict-Transport-Security"] = "max-age=31536000"
        if request.url.path not in {"/docs", "/redoc", "/openapi.json"}:
            response.headers["Content-Security-Policy"] = "default-src 'self'; script-src 'self'; frame-ancestors 'none'"
            response.headers["Cache-Control"] = "no-store"
        return response

    app.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    app.include_router(auth_router)
    app.include_router(resources_router)
    return app
