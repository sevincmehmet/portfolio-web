import type { ViewMode } from "../context/viewContextBase.ts";

export const sectionIds = [
  "projeler",
  "deneyim",
  "hakkinda",
  "iletisim",
] as const;
export type SectionId = (typeof sectionIds)[number];

export interface Section {
  /** Sayfadaki id: bölümün gerçek DOM çapası */
  anchor: string;
  label: string;
  /** Turda bölüme gelince gösterilen tek cümle */
  tourNote: string;
}

const sections: Record<SectionId, Section> = {
  projeler: {
    anchor: "projeler",
    label: "Projeler",
    tourNote: "Öne çıkan işler: çözülen problem, yapılan kısım ve kanıtı.",
  },
  deneyim: {
    anchor: "kariyer",
    label: "Kariyer Geçmişi",
    tourNote: "Şirket şirket yapılan işler; ayrıntısı olanlar tıklanıyor.",
  },
  hakkinda: {
    anchor: "hakkimda",
    label: "Hakkımda",
    tourNote: "Kısaca çalışma şekli ve ekran dışındaki tarafı.",
  },
  iletisim: {
    anchor: "iletisim",
    label: "İletişim",
    tourNote: "Tur burada bitiyor. En hızlı yol e-posta.",
  },
};

// Vizyon'da "Hakkımda" bölümü yok, yerini Kariyer Geçmişi alıyor (bkz. About.tsx).
// Etiket de değişir ki asistan gitmediği bir yere gittiğini söylemesin.
export const sectionFor = (id: SectionId, view: ViewMode): Section =>
  id === "hakkinda" && view === "vizyon" ? sections.deneyim : sections[id];
