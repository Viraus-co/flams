# Flams — Kişisel Bütçe Takibi

**IST4017 Web Programlama (2026–2027 Güz) · Proje 5: Kişisel Bütçe Takibi**

**GitHub deposu:** https://github.com/Viraus-co/flams

Flams, kullanıcıların nakit, banka ve kredi hesaplarını, gelir/gider işlemlerini, kişisel kategorilerini ve aylık bütçelerini güvenle yönettiği uçtan uca bir web uygulamasıdır. Tüm finansal veriler kullanıcı bazında yalıtılır; yönetici rolü yalnızca varsayılan kategorileri yönetir ve anonim kullanıcı sayısını görür.

## Ekran Görüntüleri

![Flams Ana Sayfa](docs/ekran-goruntuleri/01-ana-sayfa.png)

| Genel Bakış & Aylık Özet | İşlemler & Fiş Ayrıntısı |
| :---: | :---: |
| ![Genel Bakış](docs/ekran-goruntuleri/02-ozet-panel.png) | ![İşlemler](docs/ekran-goruntuleri/03-islemler.png) |

| Aylık Bütçeler (%85 Doluluk) | Yönetici Paneli (Anonim Özet & Kategoriler) |
| :---: | :---: |
| ![Bütçeler](docs/ekran-goruntuleri/04-butceler.png) | ![Yönetim Paneli](docs/ekran-goruntuleri/05-yonetim-paneli.png) |

## Teknoloji Yığını

- **Ön yüz (`istemci/`):** React 19, sıkı TypeScript (`strict: true`, tam `.tsx`), Vite 6, React Router 7, düz CSS
- **Arka uç (`sunucu/`):** Python 3.12, FastAPI, Pydantic 2, SQLAlchemy 2, SQLite
- **Kimlik doğrulama & güvenlik:** `bcrypt`, `PyJWT`, OAuth2 Password akışı (`HttpOnly` + `SameSite=Strict` çerez ve Bearer token), `CORSMiddleware`, hız sınırlama (`429` + `Retry-After`), güvenlik başlıkları, global `413` gövde sınırı, genel `500` hata yakalayıcı ve yapısal JSON güvenlik günlüğü (`X-Request-Id`)
- **Test & Dağıtım:** `pytest` (38 test), FastAPI `TestClient`, Docker Compose, Nginx, GitHub Actions CI

---

## Kurulum ve Çalıştırma

### Gereksinimler

- Python **3.12**
- Node.js **24 LTS** (en az 22) ve npm
- *(İsteğe bağlı)* Docker ve Docker Compose

### 1. Docker Compose ile Tek Komutta Başlatma (Önerilen)

```bash
cp .env.example .env
# .env içindeki SECRET_KEY alanına en az 32 karakterlik rastgele bir değer yazın:
# python3 -c "import secrets; print(secrets.token_urlsafe(48))"
docker compose up --build -d
```

- **Uygulama:** http://localhost:5861
- **Swagger / OpenAPI:** http://localhost:6158/docs
- SQLite veritabanı `flams_data` Docker hacminde (`/data/flams.db`) kalıcı olarak saklanır.
- `SEED_DEMO=true` iken demo hesapları otomatik hazırlanır (üretimde `SEED_DEMO=false` ve `COOKIE_SECURE=true` kullanın).

### 2. Yerel Geliştirme Kurulumu

#### Sunucu (`sunucu/`)

**macOS / Linux:**
```bash
cd sunucu
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env
python -c 'import secrets; p=".env"; t=open(p).read().replace("SECRET_KEY=", f"SECRET_KEY={secrets.token_urlsafe(48)}", 1); open(p,"w").write(t)'
python -m app.tohum
cd ..
```

**Windows (PowerShell):**
```powershell
cd sunucu
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
Copy-Item .env.example .env
$key = .\.venv\Scripts\python.exe -c 'import secrets; print(secrets.token_urlsafe(48))'
(Get-Content .env) -replace '^SECRET_KEY=$', "SECRET_KEY=$key" | Set-Content .env
.\.venv\Scripts\python.exe -m app.tohum
cd ..
```

> `python -m app.tohum` idempotenttir; tekrar çalıştırıldığında mevcut demo hesaplarını bozmaz. `.env` ve `*.db` dosyaları Git dışında tutulur.

#### İstemci (`istemci/`)

```bash
cd istemci
npm ci
cd ..
```

#### Çalıştırma

Tek komutla her iki servisi başlatmak için repo kökünde:

```bash
npm run dev
```

Veya ayrı terminallerde elle başlatmak için:

```bash
# Terminal 1 — Sunucu (http://127.0.0.1:6158/docs)
cd sunucu && .venv/bin/python -m uvicorn app.main:create_app --factory --reload --port 6158

# Terminal 2 — İstemci (http://localhost:5861)
cd istemci && npm run dev
```

Vite geliştirme sunucusu `/api` isteklerini `6158` portundaki FastAPI sunucusuna aktarır.

---

## Deneme Hesapları

`python -m app.tohum` (veya Docker'da `SEED_DEMO=true`) ile aşağıdaki iki rol hazır gelir:

| Rol | E-posta | Parola | Yetki |
| --- | --- | --- | --- |
| Kullanıcı (`kullanici`) | `demo@flams.example` | `FlamsDemo2026!` | Kendi hesapları, kategorileri, işlemleri, bütçeleri ve aylık raporu |
| Yönetici (`yonetici`) | `yonetim@flams.example` | `FlamsDemo2026!` | Varsayılan kategoriler ve anonim kullanıcı sayısı (kişisel işlem görmez) |

---

## Testler ve Derleme Doğrulaması

```bash
# Sunucu testleri (38 pytest testi — geçici SQLite üzerinde izole çalışır)
cd sunucu && .venv/bin/python -m pytest -q

# İstemci tip denetimi (sıkı TypeScript, tüm src/*.ts(x)) ve üretim derlemesi
cd istemci && npx tsc --noEmit && npm run build
```

---

## Veritabanı Şeması

![Flams Veritabanı İlişki Haritası](flams-db-iliski-haritasi.png)

---

## API Özeti

Aşağıdaki yollar doğrudan FastAPI sunucusuna (`:6158`) aittir; tarayıcı erişimi Vite/Nginx üzerinden `/api` önekiyle çalışır.

| Metot ve Yol | Erişim | Açıklama |
| --- | --- | --- |
| `POST /auth/kayit`, `POST /auth/token` | Herkese açık | Kayıt JSON (`201`), giriş OAuth2 form-encoded (`200`, hız sınırlı `429`). |
| `GET /auth/ben`, `POST /auth/cikis`, `DELETE /auth/ben` | Oturum | Profil bilgisi, oturumu kapatma (`204`) ve kullanıcıyı tüm verileriyle (`CASCADE`) silme (`204`). |
| `GET/POST /hesaplar`, `GET/PUT/DELETE /hesaplar/{id}` | Kayıt sahibi | Hesap yönetimi; güncel bakiye sunucuda SQL `SUM` ile hesaplanır. |
| `GET/POST /kategoriler`, `PUT/DELETE /kategoriler/{id}` | Oturum / sahibi | Varsayılan + kişisel kategoriler; kullanılan kategori silinemez (`409`). |
| `GET/POST /islemler`, `GET/PUT/DELETE /islemler/{id}` | Kayıt sahibi | Tarih, hesap, kategori, tür, Türkçe uyumlu metin araması (`q`) ve sayfalama (`sayfa`, `boyut`). |
| `GET /islemler/disa-aktar`, `POST /islemler/ice-aktar` | Oturum | Filtreli CSV dışa aktarma (`text/csv`) ve toplu CSV içe aktarma (tek transaction). |
| `GET/POST /butceler`, `GET/PUT/DELETE /butceler/{id}` | Kayıt sahibi | Aylık kategori bütçesi; aynı kullanıcı/kategori/ay tekrarı `409`. |
| `GET /raporlar/aylik?ay=YYYY-AA` | Oturum | SQL `func.sum` + `group_by` ile gelir, gider, net, kategori harcaması ve bütçe doluluğu. |
| `GET /yonetim/ozet`, `POST/PUT /yonetim/kategoriler` | Yönetici | Anonim kullanıcı sayısı ve varsayılan kategori yönetimi (normal kullanıcıya `403`). |

> Kimlik yoksa `401`, rol yetersizse veya CSRF ihlalinde `403`, başka kullanıcıya ait tekil kayıt isteklerinde bilgi sızdırmamak için `404` döner.

---

## Ek Puan Özellikleri ve Deneme Adımları

- **E1 — Güvenlik sertleştirme:**
  - **Hız sınırlama:** `POST /auth/token` ucunda sabit pencere (`RATE_LIMIT_MAX_ATTEMPTS=5`, `RATE_LIMIT_WINDOW_SECONDS=60`). 6. ardışık denemede `429 Too Many Requests` ve `Retry-After` başlığı döner; istemci bekleme süresini kullanıcıya gösterir (`test_login_rate_limit_returns_429_with_retry_after`).
  - **Güvenlik başlıkları, gövde sınırı ve güvenli hata/günlükleme:** Tüm API yanıtlarına `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Content-Security-Policy`, `Cache-Control: no-store` ve `X-Request-Id` eklenir (`COOKIE_SECURE=true` iken `Strict-Transport-Security` etkinleşir). 1 MB üzeri istekler `413` ile erken reddedilir; beklenmeyen hatalar traceback sızdırmadan genel `500` döner ve başarısız girişler parola/e-posta içermeden yapısal JSON olarak loglanır.
  - **Hesap silmede tam veri temizliği:** Profil sayfasındaki *"Hesabımı sil"* (iki adımlı onay) akışı veya `DELETE /auth/ben` çağrıldığında kullanıcıya ait tüm hesap, kategori, işlem ve bütçeler `ON DELETE CASCADE` ile silinir (`test_delete_profile_cascades_all_user_data`).
  - **Kısa tehdit modeli:** Güven sınırı istemci → API geçididir. IDOR (`owned()` + `404`), XSS (React JSX + `HttpOnly` çerez + CSP), CSRF (`SameSite=Strict` + `Origin == Host` + `CORSMiddleware` beyaz listesi), SQLi (SQLAlchemy 2 parametreli sorgular) ve kaba kuvvet (`bcrypt` + `DUMMY_HASH` + hız sınırlama) katmanlı biçimde ele alınır (ayrıntılı OWASP Top 10:2025 tablosu [teknik raporda](teslim/Flams-Rapor.pdf)).
- **E2 — Docker Compose & GitHub Actions CI:**
  - `docker compose up --build -d` ile `sunucu` (`6158`, `flams_data:/data` kalıcı hacim, `healthcheck`) ve `istemci` (`5861`, multi-stage build + Nginx ters vekil) tek komutla ayağa kalkar. *(Üretimde `sunucu` port yayını kaldırılarak trafiğin yalnızca Nginx üzerinden geçmesi önerilir.)*
  - `.github/workflows/ci.yml` her `push` ve `pull_request` üzerinde `sunucu-testleri` (`pytest`), `istemci-derleme` (`tsc --noEmit` + `npm run build`) ve bunlara bağlı (`needs:`) `imaj-derleme` (`docker build`) işlerini çalıştırır.
- **E3 — SQL ile toplama & bileşik kısıt:**
  - `GET /raporlar/aylik?ay=YYYY-AA` harcama ve gelir toplamlarını `func.sum(Entry.amount)` + `group_by(Entry.category_id, Category.kind)` ile tek SQL sorgusunda hesaplar.
  - `butceler` tablosundaki `UniqueConstraint("user_id", "category_id", "month")` yarış durumlarında bile veritabanı düzeyinde `409` garantisi verir.
- **E4 — CSV dışa / içe aktarma:**
  - Dışa aktarma: İşlemler sayfasındaki *"CSV indir"* düğmesi veya `GET /api/islemler/disa-aktar` (`flams-islemler.csv` indirir; formül enjeksiyonuna karşı `csv_safe` korumalıdır).
  - İçe aktarma: İşlemler sayfasındaki *"CSV içe aktar"* düğmesi veya `POST /api/islemler/ice-aktar` (`multipart/form-data`, `dosya` alanı, en fazla 1 MB/`413`) ile `tarih,baslik,hesap_id,kategori_id,tutar_kurus` başlıklı CSV dosyasını sahiplik kontrolü yaparak tek transaction içinde aktarır; hata olursa rollback yapar (`test_csv_export_and_import_roundtrip_and_isolation`).

---

## Bilinen Sınırlar

- Hız sınırlayıcı sayaçları tek süreçte bellek içinde `request.client.host` anahtarıyla tutulur; çoklu konteyner/ters vekil ölçeklemesinde Redis gibi paylaşılan bir depo ve güvenilir proxy'den `X-Real-IP` okunması gerekir.
- Varsayılan kurulum yerel geliştirme/demo içindir; internetten erişilen üretim ortamında HTTPS/TLS sonlandırması, `COOKIE_SECURE=true`, `SEED_DEMO=false` ve gerçek `CORS_ORIGINS` değeri kullanılmalıdır.
- İşlemler ekranı sunucu sayfalamasını kullanır; yönetim özeti gizlilik gereği yalnızca anonim kullanıcı sayısını gösterir.

## Görseller ve Kaynaklar

Hero, giriş, kayıt ve nesne illüstrasyonları ImageGen ile üretilmiştir; işlem fişindeki marka görsellerinin bir bölümü Wikimedia Commons üzerinden yüklenir. `vite-plugin-singlefile` tek HTML istemci çıktısı üretir; Windows uyumluluğu için `@rollup/wasm-node` kullanılır.

## Teslim Dosyaları

- [Teknik rapor](teslim/Flams-Rapor.pdf)
