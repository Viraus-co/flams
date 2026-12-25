# Flams

Web Programlama (IST4017), Proje 5: Kişisel Bütçe Takibi. Kullanıcılar nakit, banka ve kredi hesaplarını, gelir/gider işlemlerini, kişisel kategorilerini ve aylık bütçelerini yönetir. Yönetici, varsayılan kategorileri düzenler ve anonim kullanıcı sayısını görür.

## Kurulum

### Docker ile hızlı başlatma

Docker ve Docker Compose kuruluysa tek adımda çalıştırabilirsin:

```bash
cp .env.example .env
# .env içindeki SECRET_KEY alanına en az 32 karakterlik rastgele bir değer yaz
docker compose up --build -d
```

Uygulama [localhost:5861](http://localhost:5861), API belgeleri [localhost:6158/docs](http://localhost:6158/docs) adresinde açılır. SQLite veritabanı `flams_data` Docker volume'unda kalıcı olarak saklanır. Demo hesapları `SEED_DEMO=true` iken otomatik hazırlanır (üretimde `SEED_DEMO=false` ve `COOKIE_SECURE=true` kullanın).

### Yerel kurulum

Python 3.12, Node.js 24 LTS (en az 22) ve npm gerekir. İlk kurulum için aşağıdaki sunucu ve istemci adımlarını tamamla.

### Sunucu

```powershell
cd sunucu
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
$key = .\.venv\Scripts\python.exe -c 'import secrets; print(secrets.token_urlsafe(48))'
(Get-Content .env) -replace '^SECRET_KEY=$', "SECRET_KEY=$key" | Set-Content .env
.\.venv\Scripts\python.exe -m app.tohum
cd ..
```

İlk kurulumda `.env` dosyasını oluştur. Sonraki başlatmalarda aynı dosyayı kullan. API belgeleri [localhost:6158/docs](http://127.0.0.1:6158/docs) adresinde açılır. Tohum komutu tekrar çalıştırılabilir ve var olan demo hesaplarını değiştirmez. Demo hesapları yerel kullanım içindir.

### İstemci

```powershell
cd istemci
npm.cmd ci
cd ..
```

### Geliştirme sunucularını başlat

Repo kökünde şu komutu çalıştır:

```powershell
npm run dev
```

Bu komut Vite ve FastAPI sunucularını başlatır. İkisi de açıksa çalışan adresi gösterir.

Tarayıcıdan [localhost:5861](http://localhost:5861) adresini aç. Vite, `/api` isteklerini 6158 numaralı porttaki FastAPI sunucusuna aktarır.

| Rol | E-posta | Parola |
| --- | --- | --- |
| Kullanıcı | `demo@flams.example` | `FlamsDemo2026!` |
| Yönetici | `yonetim@flams.example` | `FlamsDemo2026!` |

## Testler

```powershell
# sunucu klasöründe
.\.venv\Scripts\python.exe -m pytest -q
# istemci klasöründe
npm.cmd exec -- tsc --noEmit
npm.cmd run build
```

## Veritabanı şeması

![Flams Veritabanı İlişki Haritası](flams-db-iliski-haritasi.png)

## API özeti

Aşağıdaki yollar doğrudan FastAPI sunucusuna aittir. Tarayıcının Vite üzerinden erişimi `/api` önekiyle çalışır.

| Metot ve yol | Erişim ve işlev |
| --- | --- |
| `POST /auth/kayit`, `POST /auth/token` | Herkese açık. Kayıt JSON, giriş OAuth2 form verisi alır. |
| `GET /auth/ben`, `POST /auth/cikis` | Oturum bilgisi ve tarayıcı oturumunu kapatma. |
| `GET/POST /hesaplar`, `GET/PUT/DELETE /hesaplar/{id}` | Kullanıcının hesapları. Bakiye sunucuda hesaplanır. |
| `GET/POST /kategoriler`, `PUT/DELETE /kategoriler/{id}` | Varsayılan ve kişisel kategoriler listelenir. Kullanıcı kendi kategorisini değiştirir. |
| `GET/POST /islemler`, `GET/PUT/DELETE /islemler/{id}` | Kişisel işlem yönetimi. Liste tarih, hesap, kategori, tür, metin ve sayfa parametrelerini destekler. |
| `GET/POST /butceler`, `GET/PUT/DELETE /butceler/{id}` | Kişisel aylık bütçeler. Tekrarlanan kategori ve ay için HTTP 409. |
| `GET /raporlar/aylik?ay=YYYY-AA` | Sunucuda hesaplanan gelir, gider, net, kategori harcaması ve bütçe doluluğu. |
| `GET /yonetim/ozet`, `POST/PUT /yonetim/kategoriler` | Yöneticiye özel kullanıcı sayısı ve varsayılan kategori yönetimi. |

Kimlik yoksa 401, rol yetersizse 403, başka kullanıcıya ait tekil kayıt isteklerinde 404 döner. SQLite dosyası ve `.env` Git dışında tutulur.

## Bilinen sınırlar

- Önceki prototipteki tarayıcı verisi ve eski SQLite dosyası bu sürümün veritabanına otomatik taşınmaz.
- İşlemler ekranı sunucu sayfalamasını kullanır. Bekleyen değişikliklerin ardından, diğer ekranlardaki işlem ve hesap verileri yeniden yüklenir.
- Varsayılan kurulum yerel geliştirme içindir. Demo parolalarını ve yerel çerez ayarını internetten erişilen bir sunucuda kullanmayın.
- Yönetim özeti anonim kullanıcı sayısını gösterir. Kullanıcılara ait işlem dökümü yönetim arayüzünde bulunmaz.

## Görseller ve kaynaklar

Flams’in mevcut görsel tasarımı kullanılır. Hero, giriş, kayıt ve nesne illüstrasyonları ImageGen ile üretilmiştir. İşlem fişindeki marka görsellerinin bir bölümü Wikimedia Commons üzerinden yüklenir. `vite-plugin-singlefile` tek HTML istemci çıktısı üretir. Windows uyumluluğu için Rollup’un resmî WebAssembly paketi kullanılır.

## Teslim dosyaları

- [Teknik rapor](teslim/Flams-Rapor.pdf)
