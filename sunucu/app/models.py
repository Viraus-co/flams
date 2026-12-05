from datetime import date
from uuid import uuid4

from sqlalchemy import CheckConstraint, ForeignKey, Index, UniqueConstraint
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


def new_id() -> str:
    return str(uuid4())


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "kullanicilar"
    __table_args__ = (CheckConstraint("rol IN ('kullanici', 'yonetici')"),)

    id: Mapped[str] = mapped_column(primary_key=True, default=new_id)
    name: Mapped[str]
    email: Mapped[str] = mapped_column(unique=True)
    password_hash: Mapped[str]
    rol: Mapped[str] = mapped_column(default="kullanici")


class Account(Base):
    __tablename__ = "hesaplar"
    __table_args__ = (CheckConstraint("type IN ('cash', 'bank', 'credit')"),)

    id: Mapped[str] = mapped_column(primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("kullanicilar.id", ondelete="CASCADE"), index=True)
    name: Mapped[str]
    type: Mapped[str]
    opening: Mapped[int]


class Category(Base):
    __tablename__ = "kategoriler"
    __table_args__ = (
        CheckConstraint("kind IN ('income', 'expense')"),
        UniqueConstraint("user_id", "name_key", "kind"),
    )

    id: Mapped[str] = mapped_column(primary_key=True, default=new_id)
    user_id: Mapped[str | None] = mapped_column(ForeignKey("kullanicilar.id", ondelete="CASCADE"), index=True)
    name: Mapped[str]
    name_key: Mapped[str]
    kind: Mapped[str]


Index("uq_default_category", Category.name_key, Category.kind, unique=True, sqlite_where=Category.user_id.is_(None))


class Entry(Base):
    __tablename__ = "islemler"
    __table_args__ = (
        CheckConstraint("amount > 0"),
        Index("ix_user_entry_date", "user_id", "date"),
    )

    id: Mapped[str] = mapped_column(primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("kullanicilar.id", ondelete="CASCADE"))
    account_id: Mapped[str] = mapped_column(ForeignKey("hesaplar.id", ondelete="CASCADE"), index=True)
    category_id: Mapped[str] = mapped_column(ForeignKey("kategoriler.id", ondelete="RESTRICT"), index=True)
    title: Mapped[str]
    amount: Mapped[int]
    date: Mapped[date]
    recorded_at: Mapped[int]
    has_time: Mapped[bool]


class Budget(Base):
    __tablename__ = "butceler"
    __table_args__ = (CheckConstraint("limit_cents > 0"), UniqueConstraint("user_id", "category_id", "month"))

    id: Mapped[str] = mapped_column(primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(ForeignKey("kullanicilar.id", ondelete="CASCADE"), index=True)
    category_id: Mapped[str] = mapped_column(ForeignKey("kategoriler.id", ondelete="RESTRICT"), index=True)
    month: Mapped[str]
    limit_cents: Mapped[int]
