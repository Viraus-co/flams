from datetime import date, datetime, time, timezone

from sqlalchemy import select

from .auth import hash_password
from .config import Settings
from .db import make_session_factory
from .defaults import seed_defaults
from .models import Account, Base, Budget, Entry, User

DEMO_PASSWORD = "FlamsDemo2026!"


def seed_demo(db):
    month = date.today().replace(day=1)
    for email, name, role in (
        ("demo@flams.example", "Demo Kullanıcı", "kullanici"),
        ("yonetim@flams.example", "Demo Yönetici", "yonetici"),
    ):
        if db.scalar(select(User.id).where(User.email == email)):
            continue
        user = User(email=email, name=name, rol=role, password_hash=hash_password(DEMO_PASSWORD))
        db.add(user)
        db.flush()
        account = Account(user_id=user.id, name="Banka hesabım", type="bank", opening=20000)
        db.add(account)
        db.flush()
        timestamp = int(datetime.combine(month, time(12), tzinfo=timezone.utc).timestamp() * 1000)
        for category, title, amount in (("maas", "Aylık maaş", 3250000), ("market", "Market alışverişi", 85000)):
            db.add(Entry(
                user_id=user.id, account_id=account.id, category_id=category,
                title=title, amount=amount, date=month, recorded_at=timestamp, has_time=False,
            ))
        db.add(Budget(user_id=user.id, category_id="market", month=month.strftime("%Y-%m"), limit_cents=100000))
    db.commit()


if __name__ == "__main__":
    sessions = make_session_factory(Settings().database_url)
    Base.metadata.create_all(sessions.kw["bind"])
    with sessions() as db:
        seed_defaults(db)
        seed_demo(db)
    print("Demo kullanıcı ve yönetici verileri hazır.")
