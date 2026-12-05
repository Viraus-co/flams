# Flams

Kişisel bütçe takibi için Türkçe açılış sayfası, hesap oluşturma, giriş ve genel bakış ekranı. Genel bakışta bakiye ve işlem geçmişi görünür. Gelir ve gider düğmeleri manuel bütçe kayıtları oluşturur.

## Yerel geliştirme

Node.js 22.13 veya üzeri ile proje klasöründe çalıştırın.

```sh
npm ci
npm run dev
```

`npm run build` tarayıcıda açılabilen tek dosyalık `dist/index.html` çıktısını üretir. Derlenmiş sürümde hesap ve işlem akışını kullanmak için `npm run preview` çalıştırın. Kayıtlar proje içindeki `.flams-data/accounts.sqlite` dosyasına yazılır. Bu uygulama yerel kullanım için yapılandırılmıştır.

## Görseller

Hero görseli yerleşik ImageGen ile üretildi ve `src/hero.webp` dosyası olarak eklendi. Logo istekle birlikte sağlanan görselden geliyor.

ImageGen istemi

> Use case: product-mockup. Create a wide 3:2 cinematic photorealistic CGI hero background for a Turkish personal finance web app. Edge-to-edge scene with no borders, no text, no web UI or watermark. Keep the LEFT 49 percent of the image completely empty and very dark warm oxblood to support white HTML text. On the RIGHT, a large symmetrical overhead industrial robotic gripper, descending from the top edge, holds a single wide black premium banking card horizontally and front-facing. The dark bronze two-finger claw clamps the outer edges, with articulated mechanical joints; brushed black card features a small warm copper EMV chip on the left and a single understated embossed burnt-red curved stripe on the right. No readable letters or numbers. Card and claw should occupy the right half, centered around 76 percent width, with a generous inset from the right edge. The scenery is a smooth studio cyclorama with a sunset glow: dark maroon at the upper left, deep blood red across middle, vibrant burnished orange centered beneath the floating card at lower right, gentle shadow. Warm fine rim lights, editorial cinematic luxury fintech, camera straight on. Composition should fit a panoramic website crop; position card around 66 percent image height. Leave the bottom quarter with only glow and room to crop.


Aylık bütçe bölümünün görseli de yerleşik ImageGen ile üretildi ve `src/budget.webp` dosyasına eklendi. Landing sayfasındaki aylık analiz örnek bütçe verileri kullanır.

Aylık bütçe görselinin üretim istemi

> Use case: product-mockup. Generate a square premium CGI photograph for the middle 'monthly budget' section of Flams, a Turkish personal-finance site. Warm orange and oxblood luxury aesthetic: one blank horizontal charcoal-black brushed metal bank card with a small copper EMV chip and a quiet dark red curved stripe, tilted diagonally from lower left to upper right. One distinct sculptural concentric bronze dial ring behind the card evokes a spending limit. Strong copper rim light, deep aubergine shadows, warm amber light on the lower edge, moody studio gradient, realistic material grain, beautifully simple composition, generous margins on all four sides. The entire still life should occupy 72 percent of frame. No humans, lettering, numbers, logos, interface, or watermark.

## Giriş ve kayıt kartı

Giriş ve kayıt formları ana sayfa üzerindeki ortak kartta açılır. `?sayfa=giris` ve `?sayfa=kayit` bağlantıları da aynı kartı doğrudan açar. Her formun illüstrasyonu yerleşik ImageGen ile üretildi.

Giriş görseli `src/auth-card-login.webp`

> Use case: product-mockup. Create a portrait 4:5 luxury fintech 3D product illustration, for the left illustrated panel of a Flams authentication modal. In upper 67 percent: three dramatically but elegantly layered unbranded bank cards floating, one very dark black card with understated red stripe upper left, one central burnt orange semi-transparent amber glass card with small plain metallic chip, one dark wine-purple card behind it at right. Two polished translucent amber glass bubbles with tiny abstract star and rising-line motifs, limited tiny scattered sparks. A smooth deep oxblood-red backdrop with an orange glow behind the arrangement. All cards comfortably inside margins, no logos or numbers. Keep the lower 31 percent of the image softly dark burgundy and visually quiet for a separate HTML heading. Calm premium polish, strong color without visual clutter, realistic materials. No lettering, no typography, no interface, no border, no watermark.

Kayıt görseli `src/auth-card-register.webp`

> Use case: product-mockup. Portrait 4:5 matching companion 3D product illustration for the left panel of the Flams sign-up modal. Arrange three unbranded bank cards as a rising diagonal fan in the upper 66 percent, black brushed metal at bottom-left, glowing copper glass in middle with subtle plain EMV chip, rich black-cherry metal highest on the right. Two polished orange transparent glass orbs with discreet four-point sparkle motifs, a few metallic gleams. Deep red oxblood background and subtle warm orange backlight matching a premium fintech campaign. Deliberate open margin around the objects, leave lower 31 percent entirely quiet dark wine-red for a live HTML heading. Clean realistic materials, no human, no logos, numbers, typography, interface, border, or watermark.

## İşlem fişi

İşlem ayrıntısı Flams’te kayıtlı tutar, kategori ve zamanı fiş görünümünde gösterir. Tanınan marka görselleri doğrudan Wikimedia’nın PNG adreslerinden yüklenir. Kaynaklar [McDonald’s](https://commons.wikimedia.org/wiki/File:McDonald%27s_Golden_Arches.svg), [Spotify](https://commons.wikimedia.org/wiki/File:Spotify.png) ve [IKEA](https://commons.wikimedia.org/wiki/File:Ikea_logo.svg).

Ek örnek işlemlerde [Starbucks](https://commons.wikimedia.org/wiki/File:Starbucks_coffee_wordmark.png), [Uber](https://commons.wikimedia.org/wiki/File:Uber_logo_2018.png), [Netflix](https://commons.wikimedia.org/wiki/File:Netflix-new-icon.png), [Amazon](https://commons.wikimedia.org/wiki/File:Amazon_icon.png), [Google Play](https://commons.wikimedia.org/wiki/File:Google_Play_2022_icon.svg) ve [Shell](https://commons.wikimedia.org/wiki/File:Shell_express_logo.png) için de Wikimedia PNG görselleri kullanılır.

## Çalışma alanı

Oturum açınca `/ozet`, `/hesaplar`, `/kategoriler`, `/islemler`, `/islemler/yeni`, `/islemler/:id`, `/butceler` ve `/yonetim` React Router üzerinden açılır. Genel Bakış, toplam bakiye ile başlar. Rapor ayı nakit akışı, kategori dağılımı ve bütçe doluluğu için ortaktır. İşlem formu, İşlemler ekranındaki Yeni işlem düğmesinden açılır.

Bu sürüm arayüz önizlemesidir. Mevcut sunucu giriş, oturum ve başlangıç verisini sağlar. Yeni hesap, kategori, işlem ve bütçe değişiklikleri oturum açan hesabın tarayıcısında saklanır. Yönetim ekranı örnek anonim özet kullanır. TypeScript denetimi için `npx tsc --noEmit` çalıştırılır.

İşlemler ekranının boş durum illüstrasyonu yerleşik ImageGen ile üretildi. Görsel `src/transactions-empty.webp` konumunda.

> Transparent fintech illustration of blank thermal receipt and copper magnifying glass in Flams’ warm cream and burgundy palette.

## İşlem pencereleri

Oluşturma `/islemler/yeni`, düzenleme `/islemler/:id` ve silme `/islemler/:id/sil` adreslerinde açılır. Her pencere için yerleşik ImageGen ile ayrı bir görsel üretildi.

`src/transaction-dialog-art/create.webp`

> Use case: product-mockup. Portrait 4:5 still life image for the small decorative left panel of a tasteful personal-budget transaction dialog, Flams. Minimal editorial tabletop product photography with warm cream travertine, embossed paper, brushed copper, pale sand and dark oxblood. Soft daylight, gentle realistic shadows, elegant simple shapes, no text, letters or numbers, no interface, no watermark. Center the arrangement with lots of space all around to crop. A blank small warm-ivory thermal receipt stands with a gentle paper roll at its head, next to a burgundy pen and one pale copper coin. A feeling of starting a record.

`src/transaction-dialog-art/edit.webp`

> Use case: product-mockup. Portrait 4:5 still life image for the small decorative left panel of a tasteful personal-budget transaction dialog, Flams. Minimal editorial tabletop product photography with warm cream travertine, embossed paper, brushed copper, pale sand and dark oxblood. Soft daylight, gentle realistic shadows, elegant simple shapes, no text, letters or numbers, no interface, no watermark. Center the arrangement with lots of space all around to crop. An open small ivory ledger with unprinted blank pages, a slender oxblood pencil resting diagonally across it and a calm bronze paper clip. A feeling of adjusting a record.

`src/transaction-dialog-art/remove.webp`

> Use case: product-mockup. Portrait 4:5 still life image for the small decorative left panel of a tasteful personal-budget transaction dialog, Flams. Minimal editorial tabletop product photography with warm cream travertine, embossed paper, brushed copper, pale sand and dark oxblood. Soft daylight, gentle realistic shadows, elegant simple shapes, no text, letters or numbers, no interface, no watermark. Center the arrangement with lots of space all around to crop. A single folded ivory receipt slips halfway into a dark burgundy shallow file tray with one cropped copper rim. Unprinted paper and calm restrained composition, no destruction imagery.


## Hesap pencereleri ve illüstrasyonlar

Oluşturma `/hesaplar/yeni`, düzenleme `/hesaplar/:id` ve silme `/hesaplar/:id/sil` adreslerinde açılır. Hesap türlerine ait şeffaf WebP objeleri ImageGen ile üretildi.

`src/account-objects/cash.webp`

> Use case: stylized-concept. Single isolated object illustration for Flams, a sophisticated personal finance UI, on a genuinely transparent background. Contemporary product icon, crisp very simplified geometry, graphic 3D clay vector-like render with lightly rounded contours, minimal gradients, no realistic photograph, no scene, no backing circle or colored backdrop. Cohesive palette of dark oxblood burgundy, muted terracotta, cream and one satin copper accent. Three-quarter view, centered square composition, occupy about 75% of the frame. Clean transparent cutout, no text, letters, numbers, logos, watermark, or interface. A compact open burgundy money clip wallet with two cream banknotes peeking above the top and one champagne copper coin in front. Banknotes show only a very simple debossed ring, absolutely no currency lettering. Strong simple silhouette.

`src/account-objects/bank.webp`

> Use case: stylized-concept. Single isolated object illustration for Flams, a sophisticated personal finance UI, on a genuinely transparent background. Contemporary product icon, crisp very simplified geometry, graphic 3D clay vector-like render with lightly rounded contours, minimal gradients, no realistic photograph, no scene, no backing circle or colored backdrop. Cohesive palette of dark oxblood burgundy, muted terracotta, cream and one satin copper accent. Three-quarter view, centered square composition, occupy about 75% of the frame. Clean transparent cutout, no text, letters, numbers, logos, watermark, or interface. A single matte midnight plum debit bank card with a small cream geometric chip, front facing with slight isometric perspective, with one circular copper deposit coin with a subtle indentation in front. Minimal card with two tiny rounded decorative marks.

`src/account-objects/credit.webp`

> Use case: stylized-concept. Single isolated object illustration for Flams, a sophisticated personal finance UI, on a genuinely transparent background. Contemporary product icon, crisp very simplified geometry, graphic 3D clay vector-like render with lightly rounded contours, minimal gradients, no realistic photograph, no scene, no backing circle or colored backdrop. Cohesive palette of dark oxblood burgundy, muted terracotta, cream and one satin copper accent. Three-quarter view, centered square composition, occupy about 75% of the frame. Clean transparent cutout, no text, letters, numbers, logos, watermark, or interface. A single rounded coral terracotta credit card with a small gold geometric chip and a broad tonal burgundy stripe, leaning in front of a smaller deep-oxblood card, isometric view. Clean slightly stacked silhouette, no other objects.

## Kategori ayrıntısı illüstrasyonları

Gelir ve gider objeleri yerleşik ImageGen ile şeffaf arka planlı olarak üretildi.

`src/category-objects/income.webp`

> Use case: stylized-concept. A single centered 3D object illustration for the Turkish personal budget app Flams, on a genuinely transparent square background. Same visual family as collectible finance UI objects: simplified rounded tactile geometry, matte ceramic/clay surfaces, subtle studio shading, clean silhouette, burgundy and ivory with one copper accent. Straight-on three-quarter view. Object fills approximately 76% of frame. No environment, base, floor, background color, UI, labels, letters, numbers, watermark or logos. Symbol for income: a staggered stack of three muted copper coins, against one compact upright matte eucalyptus-green tag with a softly rounded top-right corner. The tag has a single embossed cream upward arrow. Coins and tag overlap as one neat group. Palette accent muted eucalyptus green, off-white, pale copper.

`src/category-objects/expense.webp`

> Use case: stylized-concept. A single centered 3D object illustration for the Turkish personal budget app Flams, on a genuinely transparent square background. Same visual family as collectible finance UI objects: simplified rounded tactile geometry, matte ceramic/clay surfaces, subtle studio shading, clean silhouette, burgundy and ivory with one copper accent. Straight-on three-quarter view. Object fills approximately 76% of frame. No environment, base, floor, background color, UI, labels, letters, numbers, watermark or logos. Symbol for expenses: one short curled ivory paper receipt with a serrated lower edge and two simple recessed lines, leaning against a squat rounded oxblood tag with a cream downward arrow. Receipt and tag overlap as one neat group. Palette accent warm cream and dark bold terracotta oxblood.


## Bütçe illüstrasyonları

Market, yeme içme, abonelik ve genel bütçe objeleri yerleşik ImageGen ile şeffaf arka planlı olarak üretildi.

`src/budget-objects/market.webp`

> Use case: stylized-concept. A single isolated, compact 3D object illustration for a minimal personal-finance web app, built to remain instantly readable at 52 pixels. Softly rounded stylized matte clay with crisp bevels and restrained soft studio lighting, product-icon proportions, no realism or photographic environment. Palette strictly warm ivory, burgundy oxblood and one small soft brushed copper accent. Three-quarter front view with readable face, centered square composition, subject fills 76–83% of image. Genuine alpha transparent surroundings, no backdrop, ground plane, cast shadow, frame, background shape, standalone pedestal, decoration, interface, letters, numerals, currency symbols, brands, or watermarks. Subject: a single small oxblood grocery basket with simple pierced sides and one arched soft-copper handle, containing one ivory baguette and one pair of abstract muted warm-red produce shapes. Keep produce secondary to the recognizable grocery basket silhouette.

`src/budget-objects/yeme.webp`

> Use case: stylized-concept. A single isolated, compact 3D object illustration for a minimal personal-finance web app, built to remain instantly readable at 52 pixels. Softly rounded stylized matte clay with crisp bevels and restrained soft studio lighting, product-icon proportions, no realism or photographic environment. Palette strictly warm ivory, burgundy oxblood and one small soft brushed copper accent. Three-quarter front view with readable face, centered square composition, subject fills 76–83% of image. Genuine alpha transparent surroundings, no backdrop, ground plane, cast shadow, frame, background shape, standalone pedestal, decoration, interface, letters, numerals, currency symbols, brands, or watermarks. Subject: a warm-ivory ceramic plate angled toward the viewer, a burgundy neatly folded napkin under part of it, and one short copper fork laid beside the plate, tightly overlapping as one compact dining object cluster. Keep the silhouette strong with a simple plain plate.

`src/budget-objects/abonelik.webp`

> Use case: stylized-concept. A single isolated, compact 3D object illustration for a minimal personal-finance web app, built to remain instantly readable at 52 pixels. Softly rounded stylized matte clay with crisp bevels and restrained soft studio lighting, product-icon proportions, no realism or photographic environment. Palette strictly warm ivory, burgundy oxblood and one small soft brushed copper accent. Three-quarter front view with readable face, centered square composition, subject fills 76–83% of image. Genuine alpha transparent surroundings, no backdrop, ground plane, cast shadow, frame, background shape, standalone pedestal, decoration, interface, letters, numerals, currency symbols, brands, or watermarks. Subject: a compact matte oxblood calendar tile with two soft-copper loops, an ivory page with exactly one prominent copper circular repeat-arrow icon embossed at its center, and no grid, text or dates. Keep it recognizable as recurring subscriptions.

`src/budget-objects/default.webp`

> Use case: stylized-concept. A single isolated, compact 3D object illustration for a minimal personal-finance web app, built to remain instantly readable at 52 pixels. Softly rounded stylized matte clay with crisp bevels and restrained soft studio lighting, product-icon proportions, no realism or photographic environment. Palette strictly warm ivory, burgundy oxblood and one small soft brushed copper accent. Three-quarter front view with readable face, centered square composition, subject fills 76–83% of image. Genuine alpha transparent surroundings, no backdrop, ground plane, cast shadow, frame, background shape, standalone pedestal, decoration, interface, letters, numerals, currency symbols, brands, or watermarks. Subject: one compact warm-ivory open budget ledger with cover in oxblood, three embossed unmarked divider lines and a small circular copper tab on the cover, gently angled as a single compact icon. Completely blank, no text or numbers.

## Yönetim backend sözleşmesi

Yönetim ekranı WP Dönem Projeleri belgesinin 5.1, 5.5 ve 5.6 bölümlerindeki yönetici rolünü ve rotaları kullanır. Oturum yanıtındaki `account.rol` değeri `kullanici` veya `yonetici` olur. Kaydolma akışı yalnızca normal kullanıcı oluşturur. Yönetim uç noktaları rolü sunucuda denetler.

| Uç nokta | Veri |
| --- | --- |
| `GET /api/kategoriler` | Varsayılan kayıtlar `id`, `ad`, `tur` ve `kullanici_id: null` alanlarını taşır. Yerel sunucu bu uç noktada varsayılanları sunar. İstemci bunları mevcut kişisel kategorilerle birleştirir. |
| `GET /api/yonetim/ozet` | `kullanici_sayisi` toplamını döndürür. |
| `POST /api/yonetim/kategoriler` | `ad` ve `tur` (`gelir` veya `gider`) alanlarıyla varsayılan kategori ekler. |
| `PUT /api/yonetim/kategoriler` | Aynı alanlarla birlikte `id` alır ve kategori kaydını günceller. |

`src/admin-api.ts` uç nokta yanıtlarını arayüzün kategori türlerine dönüştürür. Yerel sunucu kategori değişikliklerini SQLite’a kaydeder. Kişisel kategori, hesap, işlem ve bütçe düzenlemeleri mevcut tarayıcı saklamasını kullanır.
