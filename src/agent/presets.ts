import { halfMinuteIntro, twoMinuteIntro } from "./intros.ts";
import type { AgentAction } from "./tools.ts";
import type { TourStop } from "./tour.ts";
import type { LinkedSeconds } from "./tourLink.ts";

// Hazır sorular modele gitmez: anahtar ya da kota olmasa da anında çalışır.
// Cevaplar yine site verisinden kurulur.
export interface Preset {
  question: string;
  answer: string;
  actions: AgentAction[];
  tour?: TourStop[];
  /** Paylaşım linkinden gelene panelde öne çıkarılır */
  link?: LinkedSeconds;
  /** Kutuya yazılınca da modele gitmeden bu çalışır */
  typedAs?: RegExp;
}

// Yalnız "30 saniyem var, tanıt" gibi tek başına istekler: devamında gerçek bir
// soru varsa ("2 dakikam var, Jollin'de ne yaptı?") onu model cevaplamalı.
const shortOnTime = (amount: string, unit: string) => {
  const filler =
    "(?:(?:hemen|hızlıca|kısaca|bana|knk|onu|kendini|siteyi|mehmet ali['’]?yi)[\\s,]*)*";
  return new RegExp(
    `^(?:(?:sadece|yalnızca|knk) )?(?:${amount}) ?(?:${unit})[ıi]?m var[\\s,.!]*` +
      `${filler}(?:(?:tanıt|anlat|gezdir|göster)[\\s,]*)?${filler}[.!:)]*$`,
  );
};

export const presets: Preset[] = [
  {
    question: "30 saniyem var, tanıt",
    answer:
      "Mehmet Ali kısaca bu. Merak ettiğinizi yazın ya da doğrudan ona ulaşın.",
    actions: [{ tool: "show_contact", args: {} }],
    tour: halfMinuteIntro,
    link: "30",
    typedAs: shortOnTime("30|otuz", "sn|saniye"),
  },
  {
    question: "2 dakikam var, tanıt",
    answer:
      "Mehmet Ali'nin işleri böyle. Aklınıza takılanı yazın ya da doğrudan ona ulaşın.",
    actions: [{ tool: "show_contact", args: {} }],
    tour: twoMinuteIntro,
    link: "120",
    typedAs: shortOnTime("2|iki", "dk|dakika"),
  },
  {
    question: "Nasıl ulaşırım?",
    answer: "En hızlı yol e-posta. CV ve LinkedIn de burada.",
    actions: [{ tool: "show_contact", args: {} }],
  },
];

/** Cevaplı hazır soru değil, form açar */
export const JOB_BUTTON = "İlanı yapıştır, uyuyor mu bak";
export const JOB_QUESTION = "İlan ona uyuyor mu?";

export const presetTyped = (question: string): Preset | undefined => {
  const typed = question.trim().toLocaleLowerCase("tr");
  return presets.find((preset) => preset.typedAs?.test(typed));
};
