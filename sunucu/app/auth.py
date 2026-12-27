from datetime import datetime, timedelta, timezone
import time
from typing import Annotated

import bcrypt
import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .db import get_db
from .logging_config import logger
from .models import User
from .schemas import RegisterIn, TokenOut, UserOut

router = APIRouter(prefix="/auth", tags=["Oturum"])
oauth2 = OAuth2PasswordBearer(tokenUrl="/auth/token", auto_error=False)
COOKIE = "flams_session"
SESSION_SECONDS = 8 * 60 * 60
DUMMY_HASH = bcrypt.hashpw(b"dummy-password", bcrypt.gensalt())
Db = Annotated[Session, Depends(get_db)]
rate_limit_store: dict[str, tuple[int, float]] = {}


def rate_limiter(request: Request) -> None:
    """Fixed-window login rate limiter (Hafta 12 pattern): returns 429 + Retry-After."""
    settings = request.app.state.settings
    key = request.client.host if request.client else "unknown"
    now = time.monotonic()

    count, window_start = rate_limit_store.get(key, (0, now))
    if now - window_start >= settings.rate_limit_window_seconds:
        count, window_start = 0, now

    count += 1
    rate_limit_store[key] = (count, window_start)

    if count > settings.rate_limit_max_attempts:
        remaining = max(int(settings.rate_limit_window_seconds - (now - window_start)), 1)
        raise HTTPException(
            status_code=429,
            detail="Çok fazla giriş denemesi yapıldı. Lütfen daha sonra tekrar dene.",
            headers={"Retry-After": str(remaining)},
        )


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def unauthorized():
    return HTTPException(401, "Devam etmek için giriş yap.", headers={"WWW-Authenticate": "Bearer"})


def current_user(request: Request, db: Db, bearer: Annotated[str | None, Depends(oauth2)]) -> User:
    token = bearer or request.cookies.get(COOKIE)
    if not token:
        raise unauthorized()
    try:
        claims = jwt.decode(
            token, request.app.state.settings.secret_key.get_secret_value(),
            algorithms=["HS256"], options={"require": ["sub", "exp"]},
        )
    except jwt.InvalidTokenError:
        raise unauthorized() from None
    user = db.get(User, claims["sub"])
    if user is None:
        raise unauthorized()
    return user


SignedIn = Annotated[User, Depends(current_user)]


def admin_user(user: SignedIn) -> User:
    if user.rol != "yonetici":
        raise HTTPException(403, "Yönetici yetkisi gerekiyor.")
    return user


Admin = Annotated[User, Depends(admin_user)]


def start_session(request: Request, response: Response, user: User) -> TokenOut:
    settings = request.app.state.settings
    token = jwt.encode(
        {"sub": user.id, "exp": datetime.now(timezone.utc) + timedelta(seconds=SESSION_SECONDS)},
        settings.secret_key.get_secret_value(), algorithm="HS256",
    )
    response.set_cookie(
        COOKIE, token, max_age=SESSION_SECONDS, httponly=True,
        samesite="strict", secure=settings.cookie_secure,
    )
    response.headers["Cache-Control"] = "no-store"
    return TokenOut(access_token=token)


@router.post("/kayit", response_model=UserOut, status_code=201)
def register(data: RegisterIn, request: Request, response: Response, db: Db):
    user = User(name=data.name, email=data.email.lower(), password_hash=hash_password(data.password), rol="kullanici")
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Bu e-posta adresiyle zaten bir hesap var.") from None
    start_session(request, response, user)
    return user


@router.post("/token", response_model=TokenOut, dependencies=[Depends(rate_limiter)])
def login(form: Annotated[OAuth2PasswordRequestForm, Depends()], request: Request, response: Response, db: Db):
    user = db.scalar(select(User).where(User.email == form.username.strip().lower()))
    password = form.password.encode()
    if len(password) > 72 or not bcrypt.checkpw(password, user.password_hash.encode() if user else DUMMY_HASH) or user is None:
        logger.warning("basarisiz giris denemesi", extra={"event": "guvenlik_olayi", "tur": "basarisiz_giris"})
        raise HTTPException(401, "E-posta adresi veya parola hatalı.", headers={"WWW-Authenticate": "Bearer"})
    return start_session(request, response, user)


@router.get("/ben", response_model=UserOut)
def profile(user: SignedIn):
    return user


@router.post("/cikis", status_code=204)
def logout(response: Response):
    response.delete_cookie(COOKIE)


@router.delete("/ben", status_code=204)
def delete_profile(user: SignedIn, response: Response, db: Db):
    db.delete(user)
    db.commit()
    response.delete_cookie(COOKIE)
