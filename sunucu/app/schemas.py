from datetime import date
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator
from pydantic.alias_generators import to_camel


class Schema(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, validate_by_name=True, from_attributes=True)


Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=70)]
Month = Annotated[str, StringConstraints(pattern=r"^[0-9]{4}-(0[1-9]|1[0-2])$")]
PositiveMoney = Annotated[int, Field(strict=True, gt=0, le=99999999999)]
Kind = Literal["income", "expense"]


class RegisterIn(Schema):
    name: Name
    email: Annotated[str, StringConstraints(strip_whitespace=True, max_length=254, pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$")]
    password: Annotated[str, Field(min_length=8, max_length=72)]

    @field_validator("password")
    @classmethod
    def check_bcrypt_bytes(cls, value: str) -> str:
        if len(value.encode()) > 72:
            raise ValueError("Parola en fazla 72 bayt olabilir.")
        return value


class UserOut(Schema):
    id: str
    name: str
    email: str
    rol: Literal["kullanici", "yonetici"]


class TokenOut(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"


class AccountIn(Schema):
    name: Name
    type: Literal["cash", "bank", "credit"]
    opening: int = Field(strict=True, ge=-99999999999, le=99999999999)


class AccountOut(AccountIn):
    id: str
    balance: int


class CategoryIn(Schema):
    name: Name
    kind: Kind


class CategoryOut(CategoryIn):
    id: str
    user_id: str | None


class AdminCategoryIn(CategoryIn):
    id: str


class AdminSummaryOut(Schema):
    user_count: int


class EntryIn(Schema):
    account_id: str = Field(min_length=1, max_length=100)
    category_id: str = Field(min_length=1, max_length=100)
    amount: PositiveMoney
    date: date
    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
    recorded_at: int | None = Field(default=None, strict=True, ge=0, le=253402300799999)
    has_time: bool = False


class EntryOut(Schema):
    id: str
    account_id: str
    category_id: str
    cents: int
    date: date
    title: str
    recorded_at: int
    has_time: bool


class EntryPage(Schema):
    items: list[EntryOut]
    total: int
    page: int
    page_size: int


class BudgetIn(Schema):
    category_id: str = Field(min_length=1, max_length=100)
    month: Month
    limit: PositiveMoney


class BudgetOut(BudgetIn):
    id: str


class BudgetProgress(Schema):
    id: str
    category_id: str
    limit: int
    spent: int
    percent: int


class ReportOut(Schema):
    month: str
    income: int
    expense: int
    net: int
    spending: dict[str, int]
    budgets: list[BudgetProgress]
