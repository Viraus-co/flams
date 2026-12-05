from contextlib import asynccontextmanager
from urllib.parse import urlsplit

from fastapi import FastAPI, Request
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
            if urlsplit(origin).netloc != request.headers.get("host"):
                return JSONResponse({"detail": "İstek kaynağı doğrulanamadı."}, status_code=403)
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        if request.url.path not in {"/docs", "/redoc", "/openapi.json"}:
            response.headers["Cache-Control"] = "no-store"
        return response

    app.include_router(auth_router)
    app.include_router(resources_router)
    return app
