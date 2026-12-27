from calendar import monthrange
import csv
import io
from datetime import date, datetime, timezone
from typing import Annotated, TypeVar

from fastapi import APIRouter, File, HTTPException, Query, Request, Response, UploadFile
from sqlalchemy import case, func, or_, select
from sqlalchemy.exc import IntegrityError

from .auth import Admin, Db, SignedIn
from .defaults import category_key
from .models import Account, Budget, Category, Entry
from .models import User
from .schemas import (
    AccountIn, AccountOut, AdminCategoryIn, AdminSummaryOut, BudgetIn, BudgetOut,
    BudgetProgress, CategoryIn, CategoryOut, EntryIn, EntryOut, EntryPage, Kind, ReportOut,
)

router = APIRouter()
Owned = TypeVar("Owned", Account, Budget, Entry)


def owned(db: Db, model: type[Owned], record_id: str, user: User) -> Owned:
    row = db.scalar(select(model).where(model.id == record_id, model.user_id == user.id))
    if row is None:
        raise HTTPException(404, "Kayıt bulunamadı.")
    return row


def visible_categories(user: User):
    return or_(Category.user_id == user.id, Category.user_id.is_(None))


def category_for(db: Db, category_id: str, user: User) -> Category:
    category = db.scalar(select(Category).where(Category.id == category_id, visible_categories(user)))
    if category is None:
        raise HTTPException(404, "Kategori bulunamadı.")
    return category


def commit(db: Db, message: str):
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, message) from None


def account_response(account: Account, change: int = 0) -> AccountOut:
    return AccountOut(id=account.id, name=account.name, type=account.type, opening=account.opening, balance=account.opening + change)


def account_balances(db: Db, user: User, account_id: str | None = None):
    changes = (
        select(Entry.account_id, func.sum(case((Category.kind == "expense", -Entry.amount), else_=Entry.amount)).label("change"))
        .join(Category, Category.id == Entry.category_id)
        .where(Entry.user_id == user.id)
        .group_by(Entry.account_id)
        .subquery()
    )
    statement = (
        select(Account, func.coalesce(changes.c.change, 0))
        .outerjoin(changes, Account.id == changes.c.account_id)
        .where(Account.user_id == user.id)
        .order_by(Account.name, Account.id)
    )
    if account_id:
        statement = statement.where(Account.id == account_id)
    return [account_response(account, change) for account, change in db.execute(statement)]


@router.get("/hesaplar", response_model=list[AccountOut], tags=["Hesaplar"])
def accounts(db: Db, user: SignedIn):
    return account_balances(db, user)


@router.post("/hesaplar", response_model=AccountOut, status_code=201, tags=["Hesaplar"])
def create_account(data: AccountIn, db: Db, user: SignedIn):
    row = Account(**data.model_dump(), user_id=user.id)
    db.add(row)
    db.commit()
    return account_response(row)


@router.get("/hesaplar/{record_id}", response_model=AccountOut, tags=["Hesaplar"])
def get_account(record_id: str, db: Db, user: SignedIn):
    result = account_balances(db, user, record_id)
    if not result:
        raise HTTPException(404, "Hesap bulunamadı.")
    return result[0]


@router.put("/hesaplar/{record_id}", response_model=AccountOut, tags=["Hesaplar"])
def update_account(record_id: str, data: AccountIn, db: Db, user: SignedIn):
    row = owned(db, Account, record_id, user)
    row.name, row.type, row.opening = data.name, data.type, data.opening
    db.commit()
    return get_account(record_id, db, user)


@router.delete("/hesaplar/{record_id}", status_code=204, tags=["Hesaplar"])
def delete_account(record_id: str, db: Db, user: SignedIn):
    db.delete(owned(db, Account, record_id, user))
    db.commit()


@router.get("/kategoriler", response_model=list[CategoryOut], tags=["Kategoriler"])
def categories(db: Db, user: SignedIn):
    return list(db.scalars(select(Category).where(visible_categories(user)).order_by(Category.user_id.is_not(None), Category.name)))


def save_category(db: Db, user_id: str | None, data: CategoryIn, row: Category | None = None):
    if row is None:
        row = Category(user_id=user_id, name=data.name, name_key=category_key(data.name), kind=data.kind)
        db.add(row)
    else:
        if row.kind != data.kind and (
            db.scalar(select(Entry.id).where(Entry.category_id == row.id).limit(1))
            or db.scalar(select(Budget.id).where(Budget.category_id == row.id).limit(1))
        ):
            raise HTTPException(409, "İşlemde veya bütçede kullanılan kategorinin türü değiştirilemez.")
        row.name, row.name_key, row.kind = data.name, category_key(data.name), data.kind
    commit(db, "Bu türde aynı adlı kategori var.")
    return row


@router.post("/kategoriler", response_model=CategoryOut, status_code=201, tags=["Kategoriler"])
def create_category(data: CategoryIn, db: Db, user: SignedIn):
    return save_category(db, user.id, data)


def personal_category(db: Db, record_id: str, user: User):
    row = db.scalar(select(Category).where(Category.id == record_id, Category.user_id == user.id))
    if row is None:
        raise HTTPException(404, "Kategori bulunamadı.")
    return row


@router.put("/kategoriler/{record_id}", response_model=CategoryOut, tags=["Kategoriler"])
def update_category(record_id: str, data: CategoryIn, db: Db, user: SignedIn):
    return save_category(db, user.id, data, personal_category(db, record_id, user))


@router.delete("/kategoriler/{record_id}", status_code=204, tags=["Kategoriler"])
def delete_category(record_id: str, db: Db, user: SignedIn):
    db.delete(personal_category(db, record_id, user))
    commit(db, "İşlemde veya bütçede kullanılan kategori silinemez.")


@router.get("/yonetim/ozet", response_model=AdminSummaryOut, tags=["Yönetim"])
def admin_summary(db: Db, _admin: Admin):
    count = db.scalar(select(func.count()).select_from(User).where(User.rol == "kullanici"))
    return AdminSummaryOut(user_count=count)


@router.post("/yonetim/kategoriler", response_model=CategoryOut, status_code=201, tags=["Yönetim"])
def create_default(data: CategoryIn, db: Db, _admin: Admin):
    return save_category(db, None, data)


@router.put("/yonetim/kategoriler", response_model=CategoryOut, tags=["Yönetim"])
def update_default(data: AdminCategoryIn, db: Db, _admin: Admin):
    row = db.scalar(select(Category).where(Category.id == data.id, Category.user_id.is_(None)))
    if row is None:
        raise HTTPException(404, "Kategori bulunamadı.")
    return save_category(db, None, data, row)


def entry_response(row: Entry, kind: str) -> EntryOut:
    return EntryOut(
        id=row.id, title=row.title, account_id=row.account_id, category_id=row.category_id,
        cents=-row.amount if kind == "expense" else row.amount, date=row.date,
        recorded_at=row.recorded_at, has_time=row.has_time,
    )


@router.get("/islemler", response_model=EntryPage, tags=["İşlemler"])
def entries(
    db: Db, user: SignedIn, baslangic: date | None = None, bitis: date | None = None,
    hesap_id: Annotated[str | None, Query(alias="hesapId")] = None,
    kategori_id: Annotated[str | None, Query(alias="kategoriId")] = None,
    tur: Kind | None = None, sayfa: Annotated[int, Query(ge=1)] = 1,
    boyut: Annotated[int, Query(ge=1, le=100)] = 20,
    q: Annotated[str, Query(max_length=150)] = "",
):
    if baslangic and bitis and baslangic > bitis:
        raise HTTPException(422, "Başlangıç tarihi bitiş tarihinden sonra olamaz.")
    conditions = [Entry.user_id == user.id]
    for value, column in ((hesap_id, Entry.account_id), (kategori_id, Entry.category_id), (tur, Category.kind)):
        if value is not None:
            conditions.append(column == value)
    if baslangic:
        conditions.append(Entry.date >= baslangic)
    if bitis:
        conditions.append(Entry.date <= bitis)
    if search := category_key(q.strip()):
        conditions.append(func.instr(func.flams_casefold(Entry.title + " " + Category.name), search) > 0)
    statement = select(Entry, Category.kind).join(Category, Category.id == Entry.category_id).where(*conditions)
    total = db.scalar(select(func.count()).select_from(statement.subquery()))
    result = db.execute(statement.order_by(Entry.date.desc(), Entry.recorded_at.desc(), Entry.id.desc()).offset((sayfa - 1) * boyut).limit(boyut))
    return EntryPage(items=[entry_response(row, kind) for row, kind in result], total=total, page=sayfa, page_size=boyut)


def save_entry(data: EntryIn, db: Db, user: User, row: Entry | None = None):
    owned(db, Account, data.account_id, user)
    category = category_for(db, data.category_id, user)
    values = data.model_dump()
    if data.recorded_at is None:
        values["recorded_at"] = int(datetime.now(timezone.utc).timestamp() * 1000)
    if row is None:
        row = Entry(**values, user_id=user.id)
        db.add(row)
    else:
        for key, value in values.items():
            setattr(row, key, value)
    commit(db, "Hesap veya kategori değişti. İşlemi yeniden dene.")
    return entry_response(row, category.kind)


@router.post("/islemler", status_code=201, response_model=EntryOut, tags=["İşlemler"])
def create_entry(data: EntryIn, db: Db, user: SignedIn):
    return save_entry(data, db, user)


def csv_safe(value: str) -> str:
    return f"'{value}" if value[:1] in {"=", "+", "-", "@"} else value


@router.get("/islemler/disa-aktar", tags=["İşlemler"])
def export_entries_csv(
    db: Db, user: SignedIn, baslangic: date | None = None, bitis: date | None = None,
    hesap_id: Annotated[str | None, Query(alias="hesapId")] = None,
    kategori_id: Annotated[str | None, Query(alias="kategoriId")] = None,
    tur: Kind | None = None,
):
    if baslangic and bitis and baslangic > bitis:
        raise HTTPException(422, "Başlangıç tarihi bitiş tarihinden sonra olamaz.")
    conditions = [Entry.user_id == user.id]
    for value, column in ((hesap_id, Entry.account_id), (kategori_id, Entry.category_id), (tur, Category.kind)):
        if value is not None:
            conditions.append(column == value)
    if baslangic:
        conditions.append(Entry.date >= baslangic)
    if bitis:
        conditions.append(Entry.date <= bitis)
    rows = db.execute(
        select(Entry, Account.name, Category.name, Category.kind)
        .join(Account, Account.id == Entry.account_id)
        .join(Category, Category.id == Entry.category_id)
        .where(*conditions)
        .order_by(Entry.date.desc(), Entry.recorded_at.desc(), Entry.id.desc())
    )
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(["tarih", "baslik", "hesap_id", "hesap", "kategori_id", "kategori", "tur", "tutar_kurus"])
    for entry, account_name, category_name, kind in rows:
        signed_cents = -entry.amount if kind == "expense" else entry.amount
        writer.writerow([
            entry.date.isoformat(), csv_safe(entry.title), entry.account_id,
            csv_safe(account_name), entry.category_id, csv_safe(category_name), kind, signed_cents,
        ])
    return Response(
        content=buffer.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="flams-islemler.csv"'},
    )


@router.post("/islemler/ice-aktar", status_code=201, tags=["İşlemler"])
async def import_entries_csv(request: Request, db: Db, user: SignedIn, dosya: UploadFile = File(...)):
    raw = await dosya.read()
    if len(raw) > request.app.state.settings.max_body_bytes:
        raise HTTPException(413, "CSV dosyası 1 MB sınırını aşıyor.")
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise HTTPException(422, "CSV dosyası UTF-8 kodlamalı olmalı.") from None

    reader = csv.DictReader(io.StringIO(text))
    required = {"tarih", "baslik", "hesap_id", "kategori_id", "tutar_kurus"}
    if not reader.fieldnames or not required.issubset({name.strip() for name in reader.fieldnames}):
        raise HTTPException(422, "CSV başlıkları eksik: tarih, baslik, hesap_id, kategori_id, tutar_kurus gerekli.")

    created = 0
    now_ms = int(datetime.now(timezone.utc).timestamp() * 1000)
    try:
        for index, raw_row in enumerate(reader, start=2):
            row = {k.strip(): (v or "").strip() for k, v in raw_row.items() if k}
            if not any(row.values()):
                continue
            try:
                amount = abs(int(row["tutar_kurus"]))
                entry_date = date.fromisoformat(row["tarih"])
            except ValueError:
                raise HTTPException(422, f"Satır {index}: tarih (YYYY-AA-GG) veya tutar_kurus geçersiz.") from None
            title = row["baslik"]
            if amount <= 0 or not title or len(title) > 80:
                raise HTTPException(422, f"Satır {index}: başlık veya tutar geçersiz.")
            owned(db, Account, row["hesap_id"], user)
            category_for(db, row["kategori_id"], user)
            db.add(Entry(
                user_id=user.id, account_id=row["hesap_id"], category_id=row["kategori_id"],
                title=title, amount=amount, date=entry_date, recorded_at=now_ms + index, has_time=False,
            ))
            created += 1
        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "CSV içe aktarma sırasında ilişki hatası oluştu.") from None
    return {"imported": created}


@router.get("/islemler/{record_id}", response_model=EntryOut, tags=["İşlemler"])
def get_entry(record_id: str, db: Db, user: SignedIn):
    row = owned(db, Entry, record_id, user)
    return entry_response(row, category_for(db, row.category_id, user).kind)


@router.put("/islemler/{record_id}", response_model=EntryOut, tags=["İşlemler"])
def update_entry(record_id: str, data: EntryIn, db: Db, user: SignedIn):
    return save_entry(data, db, user, owned(db, Entry, record_id, user))


@router.delete("/islemler/{record_id}", status_code=204, tags=["İşlemler"])
def delete_entry(record_id: str, db: Db, user: SignedIn):
    db.delete(owned(db, Entry, record_id, user))
    db.commit()


def month_dates(month: str):
    try:
        year, number = map(int, month.split("-"))
        if month != f"{year:04d}-{number:02d}":
            raise ValueError()
        return date(year, number, 1), date(year, number, monthrange(year, number)[1])
    except ValueError:
        raise HTTPException(422, "Ay biçimi YYYY-AA olmalı.") from None


def budget_rows(db: Db, user: User, month: str | None = None):
    statement = select(Budget).where(Budget.user_id == user.id).order_by(Budget.month.desc(), Budget.id)
    if month is not None:
        month_dates(month)
        statement = statement.where(Budget.month == month)
    return list(db.scalars(statement))


def budget_response(row: Budget) -> BudgetOut:
    return BudgetOut(id=row.id, category_id=row.category_id, month=row.month, limit=row.limit_cents)


@router.get("/butceler", response_model=list[BudgetOut], tags=["Bütçeler"])
def budgets(db: Db, user: SignedIn, ay: str | None = None):
    return [budget_response(row) for row in budget_rows(db, user, ay)]


def save_budget(data: BudgetIn, db: Db, user: User, row: Budget | None = None):
    month_dates(data.month)
    if category_for(db, data.category_id, user).kind != "expense":
        raise HTTPException(422, "Bütçe için gider kategorisi seç.")
    match = select(Budget.id).where(Budget.user_id == user.id, Budget.category_id == data.category_id, Budget.month == data.month)
    if row is not None:
        match = match.where(Budget.id != row.id)
    message = "Bu ay ve kategori için zaten bir bütçe var."
    if db.scalar(match):
        raise HTTPException(409, message)
    if row is None:
        row = Budget(user_id=user.id, category_id=data.category_id, month=data.month, limit_cents=data.limit)
        db.add(row)
    else:
        row.category_id, row.month, row.limit_cents = data.category_id, data.month, data.limit
    commit(db, message)
    return budget_response(row)


@router.post("/butceler", status_code=201, response_model=BudgetOut, tags=["Bütçeler"])
def create_budget(data: BudgetIn, db: Db, user: SignedIn):
    return save_budget(data, db, user)


@router.get("/butceler/{record_id}", response_model=BudgetOut, tags=["Bütçeler"])
def get_budget(record_id: str, db: Db, user: SignedIn):
    return budget_response(owned(db, Budget, record_id, user))


@router.put("/butceler/{record_id}", response_model=BudgetOut, tags=["Bütçeler"])
def update_budget(record_id: str, data: BudgetIn, db: Db, user: SignedIn):
    return save_budget(data, db, user, owned(db, Budget, record_id, user))


@router.delete("/butceler/{record_id}", status_code=204, tags=["Bütçeler"])
def delete_budget(record_id: str, db: Db, user: SignedIn):
    db.delete(owned(db, Budget, record_id, user))
    db.commit()


@router.get("/raporlar/aylik", response_model=ReportOut, tags=["Raporlar"])
def monthly_report(ay: str, db: Db, user: SignedIn):
    first, last = month_dates(ay)
    totals = {"income": 0, "expense": 0}
    spending: dict[str, int] = {}
    grouped = db.execute(
        select(Entry.category_id, Category.kind, func.sum(Entry.amount))
        .join(Category, Category.id == Entry.category_id)
        .where(Entry.user_id == user.id, Entry.date.between(first, last))
        .group_by(Entry.category_id, Category.kind)
    )
    for category_id, kind, total_amount in grouped:
        amount = int(total_amount or 0)
        totals[kind] += amount
        if kind == "expense":
            spending[category_id] = amount
    progress = []
    for row in budget_rows(db, user, ay):
        spent = spending.get(row.category_id, 0)
        progress.append(BudgetProgress(id=row.id, category_id=row.category_id, limit=row.limit_cents, spent=spent, percent=spent * 100 // row.limit_cents))
    return ReportOut(month=ay, **totals, net=totals["income"] - totals["expense"], spending=spending, budgets=progress)
