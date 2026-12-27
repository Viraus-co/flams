from contextlib import asynccontextmanager
import time
import traceback
from urllib.parse import urlsplit
from uuid import uuid4

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .auth import router as auth_router
from .config import Settings
from .db import make_session_factory
from .defaults import seed_defaults
from .logging_config import logger
from .models import Base
from .resources import router as resources_router


def _apply_security_headers(response, path: str, cookie_secure: bool) -> None:
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "geolocation=(), camera=(), microphone=()"
    if cookie_secure:
        response.headers["Strict-Transport-Security"] = "max-age=31536000"
    if path not in {"/docs", "/redoc", "/openapi.json"}:
        response.headers["Content-Security-Policy"] = "default-src 'self'; script-src 'self'; frame-ancestors 'none'"
        response.headers["Cache-Control"] = "no-store"


async def unexpected_error_handler(request: Request, exc: Exception) -> JSONResponse:
    request_id = getattr(request.state, "request_id", str(uuid4()))
    logger.error(
        "beklenmeyen sunucu hatasi",
        extra={
            "istek_id": request_id,
            "metot": request.method,
            "yol": request.url.path,
            "hata_turu": type(exc).__name__,
            "iz": traceback.format_exc(),
        },
    )
    response = JSONResponse({"detail": "Beklenmeyen bir hata oluştu."}, status_code=500)
    response.headers["X-Request-Id"] = request_id
    _apply_security_headers(response, request.url.path, request.app.state.settings.cookie_secure)
    return response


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

    # CORSMiddleware en icte eklenir; asagidaki guvenlik ve gunluk katmani daha dista calisir.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )

    @app.middleware("http")
    async def protect_and_log_requests(request: Request, call_next):
        request_id = request.headers.get("x-request-id") or str(uuid4())
        request.state.request_id = request_id
        started = time.perf_counter()

        content_length = request.headers.get("content-length")
        if content_length is not None:
            try:
                if int(content_length) > settings.max_body_bytes:
                    response = JSONResponse({"detail": "İstek gövdesi 1 MB sınırını aşıyor."}, status_code=413)
                    response.headers["X-Request-Id"] = request_id
                    _apply_security_headers(response, request.url.path, settings.cookie_secure)
                    return response
            except ValueError:
                pass

        origin = request.headers.get("origin")
        if request.method in {"POST", "PUT", "DELETE", "PATCH"} and origin:
            normalized_origin = origin.rstrip("/")
            if urlsplit(origin).netloc != request.headers.get("host") and normalized_origin not in allowed_origin_set:
                response = JSONResponse({"detail": "İstek kaynağı doğrulanamadı."}, status_code=403)
                response.headers["X-Request-Id"] = request_id
                _apply_security_headers(response, request.url.path, settings.cookie_secure)
                logger.warning(
                    "istek reddedildi",
                    extra={"event": "guvenlik_olayi", "istek_id": request_id, "metot": request.method, "yol": request.url.path, "durum_kodu": 403},
                )
                return response

        response = await call_next(request)
        elapsed_ms = round((time.perf_counter() - started) * 1000, 2)
        response.headers["X-Request-Id"] = request_id
        _apply_security_headers(response, request.url.path, settings.cookie_secure)

        extra = {
            "istek_id": request_id,
            "metot": request.method,
            "yol": request.url.path,
            "durum_kodu": response.status_code,
            "sure_ms": elapsed_ms,
        }
        if response.status_code in {401, 403, 429}:
            logger.warning("guvenlik yaniti", extra={"event": "guvenlik_olayi", **extra})
        else:
            logger.info("istek tamamlandi", extra=extra)
        return response

    app.add_exception_handler(Exception, unexpected_error_handler)
    app.include_router(auth_router)
    app.include_router(resources_router)
    return app
