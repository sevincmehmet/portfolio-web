# Twin_Core — Portfolyo

İki kişilik portfolyo sitesi: **Mehmet Ali Sevinç** (Product Engineer) ve **Dursun Ali Sevinç**. Her profil kendi adresinde, aynı kod tabanından.

**Canlı:** https://twin-core.netlify.app/mas

## Öne çıkanlar

- **Üç görünüm modu:** Aynı içerik üç farklı tasarım diliyle gösteriliyor: *Vizyon* (glassmorphism), *Bento* (ızgara kartlar) ve *Zen* (minimal tipografi). Mod değiştirince bölümler framer-motion ile geçiş yapıyor.
- **Profil bazlı yönlendirme:** `/:profileId` ve `/:profileId/proje/:slug`. Her profilin içeriği tipli veri dosyalarından geliyor (`src/data/`), bileşenler profile göre veri alıyor.
- **Proje detay sayfaları:** Ekran görüntüsü galerisi, özellikler, teknolojiler ve bağlantılar. Projeler "Yapay zeka ile geliştirildi" ya da "Elle + AI" olarak etiketleniyor.
- **"Yapay Zeka ile Geliştirilenler" bölümü:** Claude Code ile nasıl çalıştığımı (planla → parçala → ajanlara yazdır → test et) ve bu süreçte geliştirdiğim projeleri anlatıyor.
- **Siteyi kullanan asistan (yalnız `/mas`):** "Bana sor" alanı soruyu cevaplar ve sayfada iş yapar: bölüme gider, proje açar, görünümü değiştirir, kısa tur attırır. Model araç seçer, kod doğrular; ayrıntı aşağıda.
- **Performans:** Animasyonlar GPU dostu (blur filtreleri kaldırıldı), arka plan ışıkları sadece masaüstünde, görseller WebP.

## Teknolojiler

React 19 · TypeScript · Vite · Tailwind CSS 4 · framer-motion · React Router 7 · Netlify

## Çalıştırma

```bash
npm install
npm run dev
npm run dev:asistan   # asistan sahte modelle: anahtar istemez, ağa çıkmaz
npm run dev:gemini    # asistan gerçek modelle: .env içinde anahtar ister (.env.example)
npm test              # Node'un kendi test aracı (Node 22.18+)
```

## Asistan

```
soru → /api/asistan (Netlify Function) → sınırlar → agent döngüsü ⇄ Gemini
                                                     │ her araç çağrısı kodda doğrulanır
sayfa ← doğrulanmış eylem + düz metin cevap ─────────┘
```

- **Araçlar tek dosyada:** `src/agent/tools.ts`. Modele giden şema da, sunucudaki ve tarayıcıdaki doğrulama da buradan çıkar. Listede olmayan araç ya da slug çalışmaz.
- **Bilgi tek kaynaktan:** `src/agent/engine/knowledge.ts`, modelin bildiklerini `src/data` içindeki MAS verisinden üretir.
- **Döngü:** `src/agent/engine/agentLoop.ts`. Cevap araç çağrısıyla aynı turda gelir; ikinci tur yalnız ret varsa ya da cevap yoksa yapılır (en çok 4 tur). 2,5 saniyede dönmeyen isteğin yanına bir yedek açılır, önce biten kazanır. Ayrıca bir cevapta en çok bir yer değişikliği.
- **Sağlayıcı:** `src/agent/engine/gemini.ts`. Başka modele geçmek `src/agent/engine/model.ts` arayüzünü uygulayan ikinci bir dosya demek.
- **Sınırlar:** IP başına dakikada 6 istek (Netlify kenarında), toplam günde 100 soru, ziyaretçi başına bunun onda biri ve en çok 20 (Netlify Blobs'ta sayaç, bütün kopyalar aynı kaydı görür). Google yoğunsa ya da cevap gecikirse ziyaretçiye kısa bir mesajla turlar ve iletişim gösterilir. Sayaca ulaşılamazsa modele gidilmez.
- **Kendi anahtarıyla kullanan ziyaretçi:** aynı döngü tarayıcıda çalışır (`src/agent/askWithOwnKey.ts`) ve doğrudan Google'a gider. Anahtar bu sitenin sunucusuna gelmez, yalnız bellekte durur, sayfa yenilenince silinir. Bu yolda günlük sınır yoktur; adım, süre ve araç doğrulaması aynıdır.
- **Paylaşım linki:** `/mas?tanit=30` ve `/mas?tanit=120` paneli açıp ilgili turu hazır gösterir, tur ziyaretçi dokununca başlar. Başka değer yok sayılır.
- **Kaynak etiketi:** model cevabın dayandığı yeri kimlikle yazar, kod yalnız `src/agent/sources.ts` listesindekileri gösterir.
- **İlan karşılaştırma:** `src/agent/engine/jobMatch.ts`. Model serbest metin yazamaz, yapılı rapor doldurur. Kaynağı sitede olmayan, yüzde içeren ya da gösterdiği işte geçmeyen bir teknolojiyi sayan satır kodda düşer; başlığı da kod yazar. İlan en çok 6000 karakter, kaydedilmez ve günlüğe yazılmaz.
- **PDF ilan:** `src/agent/pdfText.ts` ve `readPdf.ts`. PDF tarayıcıda okunur, dosya sunucuya gitmez; çıkan metin kutuya düşer ve yapıştırılan ilanla aynı yoldan geçer. pdf.js yalnız dosya seçilince iner. Sınır 5 MB ve 10 sayfa.
- **Hazır sorular** modele gitmez; anahtar ya da kota olmasa da çalışır. "30 saniyem var" ve "2 dakikam var" turlarının metni `src/agent/intros.ts` içinde; durak süresi metnin uzunluğundan hesaplanır.

| Ortam değişkeni | |
| --- | --- |
| `ASISTAN_GEMINI_KEY` | Canlıda bilerek boş: yalnız kendi anahtarını giren ziyaretçi soru sorar, turlar herkese açık |
| `ASISTAN_MODEL` | Varsayılan `gemini-3.5-flash-lite` |
| `ASISTAN_GUNLUK_SINIR` | Varsayılan `100` |

Anahtar yalnız fonksiyonda okunur; `npm run build`, tarayıcıya giden dosyalarda anahtar ya da sunucu kodu bulursa durur (`scripts/secretScan.ts`).

## Yapı

```
src/
├── agent/           Asistan: araçlar, sözleşme, durum, site eylemleri, arayüz;
│                    engine/ altında bilgi, döngü ve sağlayıcı
├── components/      Hero, About, Projects, AiProjects, ProjectDetail, ModeSwitcher...
├── context/         Görünüm modu (vizyon / bento / zen)
├── data/            Profil, hakkımda, proje ve görsel verileri (tipli)
└── assets/          Profil fotoğrafları ve hero metinleri
server/              Asistanın sunucu tarafı: istek denetimi ve sınırlar
netlify/functions/   Fonksiyon girişi
tests/               Araç doğrulama, döngü, sınırlar, bilgi türetme
public/projects/     Proje ekran görüntüleri (WebP)
```
