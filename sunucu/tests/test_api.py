from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
import pytest
from fastapi.testclient import TestClient

from app.auth import rate_limit_store
from app.config import Settings
from app.main import create_app
from app.models import User

KEY = "test-configuration-for-flams-not-a-deployment-key"
PASSWORD = "TestPassword2026!"
ACCOUNT = {"name": "Banka", "type": "bank", "opening": 10000}
PASSWORD_HASH = bcrypt.hashpw(PASSWORD.encode(), bcrypt.gensalt(rounds=4)).decode()


@pytest.fixture
def client(tmp_path):
    rate_limit_store.clear()
    app = create_app(Settings(secret_key=KEY, database_url=f"sqlite:///{(tmp_path / 'test.db').as_posix()}"))
    with TestClient(app) as client:
        with app.state.sessions() as db:
            for identity, role in (("a", "kullanici"), ("b", "kullanici"), ("admin", "yonetici")):
                db.add(User(id=identity, email=f"{identity}@flams.example", name=identity, password_hash=PASSWORD_HASH, rol=role))
            db.commit()
        yield client


def credentials(user="a"):
    token = jwt.encode({"sub": user, "exp": datetime.now(timezone.utc) + timedelta(minutes=10)}, KEY, algorithm="HS256")
    return {"Authorization": f"Bearer {token}"}


def make_account(client, user="a"):
    result = client.post("/hesaplar", json=ACCOUNT, headers=credentials(user))
    assert result.status_code == 201, result.text
    return result.json()["id"]


def entry_payload(account_id, category="market", amount=1250, day="2026-11-10"):
    return {"title": "Alışveriş", "accountId": account_id, "categoryId": category, "amount": amount, "date": day}


def make_entry(client, user="a", **fields):
    row = entry_payload(make_account(client, user)) | fields
    result = client.post("/islemler", json=row, headers=credentials(user))
    assert result.status_code == 201, result.text
    return result.json()["id"], row


def budget_payload():
    return {"month": "2026-11", "categoryId": "market", "limit": 10000}


def test_register_hashes_password_and_sets_cookie(client):
    payload = {"name": "Yeni", "email": "new@flams.example", "password": PASSWORD, "rol": "yonetici"}
    result = client.post("/auth/kayit", json=payload)
    assert result.status_code == 201
    assert result.json().keys() == {"id", "name", "email", "rol"}
    assert result.json()["rol"] == "kullanici"
    assert "httponly" in result.headers["set-cookie"].lower()
    assert client.get("/auth/ben").status_code == 200
    with client.app.state.sessions() as db:
        assert bcrypt.checkpw(PASSWORD.encode(), db.get(User, result.json()["id"]).password_hash.encode())
    assert client.post("/auth/kayit", json=payload).status_code == 409


def test_login_is_oauth_form_and_logout_clears_cookie(client):
    login = client.post("/auth/token", data={"username": "a@flams.example", "password": PASSWORD})
    assert login.status_code == 200
    assert login.json()["token_type"] == "bearer"
    assert jwt.decode(login.json()["access_token"], KEY, algorithms=["HS256"])["sub"] == "a"
    assert client.get("/auth/ben").status_code == 200
    assert client.post("/auth/cikis").status_code == 204
    assert client.get("/auth/ben").status_code == 401


def test_bad_password(client):
    result = client.post("/auth/token", data={"username": "a@flams.example", "password": "incorrect"})
    assert result.status_code == 401
    assert result.headers["www-authenticate"] == "Bearer"


@pytest.mark.parametrize("path", ["/hesaplar", "/kategoriler", "/islemler", "/butceler", "/yonetim/ozet", "/raporlar/aylik?ay=2026-11"])
def test_protected_endpoints_reject_guests(client, path):
    assert client.get(path).status_code == 401


def test_normal_user_cannot_use_admin_api(client):
    assert client.get("/yonetim/ozet", headers=credentials()).status_code == 403
    assert client.post("/yonetim/kategoriler", json={"name": "Deneme", "kind": "expense"}, headers=credentials()).status_code == 403
    assert client.put("/yonetim/kategoriler", json={"id": "market", "name": "Yeni", "kind": "expense"}, headers=credentials()).status_code == 403


def test_admin_sees_only_aggregate_and_can_manage_default_categories(client):
    headers = credentials("admin")
    assert client.get("/yonetim/ozet", headers=headers).json() == {"userCount": 2}
    result = client.post("/yonetim/kategoriler", json={"name": "Yeni", "kind": "expense"}, headers=headers)
    assert result.status_code == 201
    record = result.json()
    assert record["userId"] is None
    record["name"] = "Düzenlendi"
    assert client.put("/yonetim/kategoriler", json=record, headers=headers).json()["name"] == "Düzenlendi"
    assert client.get("/islemler", headers=headers).json()["total"] == 0


@pytest.mark.parametrize("method", ["GET", "PUT", "DELETE"])
def test_other_account_is_404(client, method):
    account_id = make_account(client, "b")
    result = client.request(method, f"/hesaplar/{account_id}", headers=credentials(), json=ACCOUNT if method == "PUT" else None)
    assert result.status_code == 404


@pytest.mark.parametrize("method", ["GET", "PUT", "DELETE"])
def test_other_entry_is_404_even_for_admin(client, method):
    entry_id, payload = make_entry(client, "b")
    for user in ("a", "admin"):
        result = client.request(method, f"/islemler/{entry_id}", headers=credentials(user), json=payload if method == "PUT" else None)
        assert result.status_code == 404


@pytest.mark.parametrize("method", ["GET", "PUT", "DELETE"])
def test_other_budget_is_404(client, method):
    budget = client.post("/butceler", json=budget_payload(), headers=credentials("b")).json()
    result = client.request(method, f"/butceler/{budget['id']}", headers=credentials(), json=budget_payload() if method == "PUT" else None)
    assert result.status_code == 404


def test_entry_relationships_check_ownership(client):
    foreign_account = make_account(client, "b")
    category = client.post("/kategoriler", json={"name": "B kişisel", "kind": "expense"}, headers=credentials("b")).json()
    own_account = make_account(client)
    assert category["id"] not in {item["id"] for item in client.get("/kategoriler", headers=credentials()).json()}
    assert client.post("/islemler", json=entry_payload(foreign_account), headers=credentials()).status_code == 404
    assert client.post("/islemler", json=entry_payload(own_account, category["id"]), headers=credentials()).status_code == 404
    entry_id, payload = make_entry(client)
    assert client.put(f"/islemler/{entry_id}", json=payload | {"accountId": foreign_account}, headers=credentials()).status_code == 404


@pytest.mark.parametrize("amount", [0, -100, 12.5, "1250"])
def test_entry_amount_requires_positive_integer(client, amount):
    assert client.post("/islemler", json=entry_payload(make_account(client), amount=amount), headers=credentials()).status_code == 422


def test_balance_is_computed_and_account_deletion_cascades(client):
    entry_id, payload = make_entry(client, amount=1250)
    account_id = payload["accountId"]
    result = client.get(f"/hesaplar/{account_id}", headers=credentials())
    assert result.json()["balance"] == 8750
    assert client.delete(f"/hesaplar/{account_id}", headers=credentials()).status_code == 204
    assert client.get(f"/islemler/{entry_id}", headers=credentials()).status_code == 404


def test_entry_list_filters_sorts_and_pages(client):
    headers = credentials()
    account = make_account(client)
    for day in ("2026-11-02", "2026-11-03", "2026-10-20"):
        assert client.post("/islemler", json=entry_payload(account, day=day), headers=headers).status_code == 201
    make_entry(client, "b")
    response = client.get("/islemler", headers=headers, params={
        "baslangic": "2026-11-01", "bitis": "2026-11-30", "hesapId": account,
        "kategoriId": "market", "tur": "expense", "sayfa": 2, "boyut": 1,
    }).json()
    assert (response["total"], response["page"], response["pageSize"]) == (2, 2, 1)
    assert response["items"][0]["date"] == "2026-11-02"


def test_duplicate_budget_is_409_per_user(client):
    headers = credentials()
    assert client.post("/butceler", json=budget_payload(), headers=headers).status_code == 201
    assert client.post("/butceler", json=budget_payload(), headers=headers).status_code == 409
    assert client.post("/butceler", json=budget_payload(), headers=credentials("b")).status_code == 201


def test_monthly_report_isolated_and_summarizes_in_cents(client):
    make_entry(client, amount=8500)
    make_entry(client, categoryId="maas", amount=17000)
    make_entry(client, "b", amount=49000)
    make_entry(client, date="2026-10-31", amount=2000)
    assert client.post("/butceler", json=budget_payload(), headers=credentials()).status_code == 201
    data = client.get("/raporlar/aylik?ay=2026-11", headers=credentials()).json()
    assert (data["income"], data["expense"], data["net"]) == (17000, 8500, 8500)
    assert data["spending"] == {"market": 8500}
    assert data["budgets"][0]["percent"] == 85
    make_entry(client, amount=2000)
    assert client.get("/raporlar/aylik?ay=2026-11", headers=credentials()).json()["budgets"][0]["percent"] == 105
    assert client.get("/raporlar/aylik?ay=2026-1", headers=credentials()).status_code == 422


def test_cross_origin_mutation_is_rejected(client):
    result = client.post("/hesaplar", json=ACCOUNT, headers=credentials() | {"Origin": "https://external.example"})
    assert result.status_code == 403


def test_cors_preflight_and_allowed_origin(client):
    preflight = client.options(
        "/hesaplar",
        headers={
            "Origin": "http://localhost:5861",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "Content-Type, Authorization",
        },
    )
    assert preflight.status_code == 200
    assert preflight.headers["access-control-allow-origin"] == "http://localhost:5861"
    assert preflight.headers["access-control-allow-credentials"] == "true"

    allowed = client.post("/hesaplar", json=ACCOUNT, headers=credentials() | {"Origin": "http://localhost:5861"})
    assert allowed.status_code == 201
    assert allowed.headers["access-control-allow-origin"] == "http://localhost:5861"
    assert allowed.headers["access-control-allow-credentials"] == "true"

    blocked_preflight = client.options(
        "/hesaplar",
        headers={
            "Origin": "https://external.example",
            "Access-Control-Request-Method": "POST",
        },
    )
    assert blocked_preflight.status_code == 400
    assert "access-control-allow-origin" not in blocked_preflight.headers


def test_login_rate_limit_returns_429_with_retry_after(client):
    for _ in range(5):
        res = client.post("/auth/token", data={"username": "a@flams.example", "password": "wrong"})
        assert res.status_code == 401
    limited = client.post("/auth/token", data={"username": "a@flams.example", "password": "wrong"})
    assert limited.status_code == 429
    assert int(limited.headers["retry-after"]) >= 1


def test_security_headers_present_on_api_responses(client):
    res = client.get("/hesaplar", headers=credentials())
    assert res.status_code == 200
    assert res.headers["x-content-type-options"] == "nosniff"
    assert res.headers["x-frame-options"] == "DENY"
    assert res.headers["referrer-policy"] == "strict-origin-when-cross-origin"
    assert "geolocation=()" in res.headers["permissions-policy"]
    assert "frame-ancestors 'none'" in res.headers["content-security-policy"]
    assert res.headers["cache-control"] == "no-store"
    assert res.headers["x-request-id"]


def test_large_request_body_returns_413(client):
    res = client.post(
        "/hesaplar",
        content=b"x" * 1_048_577,
        headers=credentials() | {"Content-Type": "application/json"},
    )
    assert res.status_code == 413
    assert res.headers["x-request-id"]


def test_unexpected_error_returns_generic_500_without_traceback(tmp_path):
    app = create_app(Settings(secret_key=KEY, database_url=f"sqlite:///{(tmp_path / 'err.db').as_posix()}"))

    @app.get("/_test-hata")
    def fail():
        raise RuntimeError("gizli-ic-hata-detayi")

    with TestClient(app, raise_server_exceptions=False) as err_client:
        res = err_client.get("/_test-hata")
    assert res.status_code == 500
    assert res.json() == {"detail": "Beklenmeyen bir hata oluştu."}
    assert "gizli-ic-hata-detayi" not in res.text
    assert "Traceback" not in res.text
    assert res.headers["x-content-type-options"] == "nosniff"


def test_failed_login_audit_log_omits_sensitive_data(client, caplog):
    from app.logging_config import logger as flams_logger

    flams_logger.propagate = True
    try:
        with caplog.at_level("WARNING", logger="flams"):
            res = client.post("/auth/token", data={"username": "a@flams.example", "password": "SuperSecretWrongPassword!"})
        assert res.status_code == 401
        assert any(getattr(rec, "tur", None) == "basarisiz_giris" for rec in caplog.records)
        joined = " ".join(rec.getMessage() + " " + str(rec.__dict__) for rec in caplog.records)
        assert "SuperSecretWrongPassword!" not in joined
        assert "a@flams.example" not in joined
    finally:
        flams_logger.propagate = False


def test_delete_profile_cascades_all_user_data(client):
    entry_id, _ = make_entry(client, amount=1500)
    assert client.post("/butceler", json=budget_payload(), headers=credentials()).status_code == 201
    assert client.delete("/auth/ben", headers=credentials()).status_code == 204
    assert client.get("/auth/ben", headers=credentials()).status_code == 401
    assert client.get(f"/islemler/{entry_id}", headers=credentials("b")).status_code == 404


def test_csv_export_and_import_roundtrip_and_isolation(client):
    _, payload = make_entry(client, amount=2450, title="Kahve")
    make_entry(client, "b", amount=9900, title="B gizli")
    exported = client.get("/islemler/disa-aktar", headers=credentials())
    assert exported.status_code == 200
    assert exported.headers["content-type"].startswith("text/csv")
    assert "Kahve" in exported.text
    assert "B gizli" not in exported.text

    account_id = payload["accountId"]
    csv_body = (
        "tarih,baslik,hesap_id,kategori_id,tutar_kurus\n"
        f"2026-11-12,Market toplu,{account_id},market,-3500\n"
        f"2026-11-13,Ek gelir,{account_id},maas,10000\n"
    )
    imported = client.post(
        "/islemler/ice-aktar",
        headers=credentials(),
        files={"dosya": ("ekstre.csv", csv_body.encode("utf-8"), "text/csv")},
    )
    assert imported.status_code == 201
    assert imported.json() == {"imported": 2}

    foreign_account = make_account(client, "b")
    bad_csv = (
        "tarih,baslik,hesap_id,kategori_id,tutar_kurus\n"
        f"2026-11-14,Sizma,{foreign_account},market,-500\n"
    )
    rejected = client.post(
        "/islemler/ice-aktar",
        headers=credentials(),
        files={"dosya": ("bad.csv", bad_csv.encode("utf-8"), "text/csv")},
    )
    assert rejected.status_code == 404
