import type { TourStop } from "./tour.ts";

// Süreye göre tanıtım turları. Metinler elle yazıldı ama içindeki her bilgi
// src/data'dan; orada bir iş değişirse burası da güncellenmeli. Toplam süre
// metin uzunluğundan hesaplanır, sınırını tests/tour.test.ts denetler.

export const halfMinuteIntro: TourStop[] = [
  {
    target: { kind: "top" },
    label: "Mehmet Ali Sevinç",
    note: "Product Engineer. Ekranı hem tasarlıyor hem kodluyor; dört yıllık deneyimi var.",
  },
  {
    target: { kind: "project", slug: "jollin" },
    label: "Jollin",
    note: "Bugün burada çalışıyor: biletleme platformunun web sitesi ve organizatör paneli.",
  },
  {
    target: { kind: "project", slug: "org-tree-asistani" },
    label: "Org Tree Asistanı",
    note: "Organizasyon ağacında çalışan AI ajanları. Yetkiyi kod denetliyor, kritik işlem insan onayı bekliyor.",
  },
  {
    target: { kind: "section", id: "iletisim" },
    label: "İletişim",
    note: "Süre doldu, söz sözdür :) En hızlı yol e-posta.",
  },
];

export const twoMinuteIntro: TourStop[] = [
  {
    target: { kind: "top" },
    label: "Mehmet Ali Sevinç",
    note: "Product Engineer. Ekranı tasarlıyor, kodluyor ve canlıya kadar götürüyor. Bilgisayar Mühendisliği mezunu, dört yıllık deneyimi var.",
  },
  {
    target: { kind: "project", slug: "jollin" },
    label: "Jollin",
    note: "Şu anki işi: etkinlik, deneyim ve kulüpleri bir araya getiren biletleme platformu. Bir ekip projesi; web arayüzünün ve organizatör panelinin büyük kısmını o geliştirdi. Site canlıda.",
  },
  {
    target: { kind: "project", slug: "org-tree-asistani" },
    label: "Org Tree Asistanı",
    note: "İki AI ajanı şirket ağacında kişi buluyor, ekip taşıyor, talep onaylıyor. Yetkiyi kod denetliyor, kritik işlem insan onayı bekliyor. Yani ajanı tatlı dille kandırmak işe yaramıyor :)",
  },
  {
    target: { kind: "project", slug: "mini-erp" },
    label: "Mini-ERP",
    note: "Birden çok şirketin personelini, vardiyasını ve bordrosunu tek yerden yöneten masaüstü uygulaması. Ürünü o tasarladı, kodu Claude Code'a parça parça yazdırıp testlerle doğruladı.",
  },
  {
    target: { kind: "project", slug: "filo-yonetim" },
    label: "Filo Yönetimi",
    note: "Artersoft'ta yaptığı iş. Yapay zekanın ürettiği, sayfa başına 1700 satıra varan kodu baştan yazdı. Arayüzü yeniledi, haritadaki canlı takip hatalarını çözdü.",
  },
  {
    target: { kind: "project", slug: "sarissa-bisiklet" },
    label: "Sarissa Bisiklet",
    note: "Bir bisiklet markasının satış sitesi: müşteri, yönetici ve bayi için üç ayrı panel. Arayüzü Mehmet Ali, backend'i ikizi Dursun Ali yazdı. Bu da canlıda.",
  },
  {
    target: { kind: "project", slug: "ai-lab" },
    label: "ai-lab",
    note: "Öğrenme tarafı: Python, LLM API ve tool use için 12 haftalık bir plan, herkese açık bir repoda. İlk hafta tamam, gerisi sırada.",
  },
  {
    target: { kind: "section", id: "deneyim" },
    label: "Kariyer Geçmişi",
    note: "En uzun durağı Detaysoft: üç yılı aşkın süre kurumsal paneller geliştirdi, hem de üniversite okurken tam zamanlı. Sonra Artersoft, bugün Jollin.",
  },
  {
    target: { kind: "section", id: "iletisim" },
    label: "İletişim",
    note: "Tur burada bitiyor. Uzaktan ya da ofiste çalışabiliyor, taşınmaya da açık. En hızlı yol e-posta; CV'si de bir tık uzakta.",
  },
];
