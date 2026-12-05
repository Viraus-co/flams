from sqlalchemy.dialects.sqlite import insert
from sqlalchemy.orm import Session

from .models import Category

CATEGORIES = (
    ("market", "Market", "expense"), ("ulasim", "Ulaşım", "expense"),
    ("kira", "Kira", "expense"), ("abonelik", "Abonelik", "expense"),
    ("yeme", "Yeme içme", "expense"), ("ofis", "Ofis", "expense"),
    ("diger", "Diğer", "expense"), ("gelir", "Gelir", "income"),
    ("maas", "Maaş", "income"), ("burs", "Burs", "income"),
)


def category_key(name: str) -> str:
    return name.translate(str.maketrans({"I": "ı", "İ": "i"})).casefold()


def seed_defaults(db: Session) -> None:
    values = [dict(id=key, name=name, name_key=category_key(name), kind=kind) for key, name, kind in CATEGORIES]
    db.execute(insert(Category).values(values).on_conflict_do_nothing())
    db.commit()
