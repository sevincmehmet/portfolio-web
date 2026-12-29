import { isSourceId, type SourceId } from "./sources.ts";
import { isRecord } from "./tools.ts";

// İlan karşılaştırmasının sonucu. Serbest metin değil alanlar: ilan metni modeli
// ikna etse bile başlığı kod yazar, kaynağı olmayan "uyuyor" ekrana çıkamaz.

export const jobFits = ["uyuyor", "kismen", "uymuyor", "ilan_degil"] as const;
export type JobFit = (typeof jobFits)[number];

export interface JobReport {
  fit: JobFit;
  matches: { text: string; source: SourceId }[];
  missing: string[];
  questions: string[];
}

const MAX_ITEM_LENGTH = 240;
const MAX_MATCHES = 4;
const MAX_MISSING = 4;
const MAX_QUESTIONS = 2;

// Yüzde ve puan uydurma bir kesinlik verir
const SCORE = /%|\byüzde\b|\bpuan|\b\d+\s*\/\s*\d+\b/i;

const item = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const clean = value
    .replace(/\*\*|__|`/g, "")
    .trim()
    .replace(/^["“](.*)["”]$/, "$1");
  return clean && clean.length <= MAX_ITEM_LENGTH && !SCORE.test(clean)
    ? clean
    : null;
};

const items = (value: unknown, max: number): string[] =>
  (Array.isArray(value) ? value : [])
    .map(item)
    .filter((text) => text !== null)
    .slice(0, max);

type ClaimCheck = (claim: string, source: SourceId) => boolean;

export const parseJobReport = (
  value: unknown,
  isSupported: ClaimCheck = () => true,
): JobReport | null => {
  if (!isRecord(value)) return null;
  const claimed = jobFits.find((fit) => fit === value.fit);
  if (!claimed) return null;
  if (claimed === "ilan_degil")
    return { fit: claimed, matches: [], missing: [], questions: [] };

  const matches = (Array.isArray(value.matches) ? value.matches : [])
    .filter(isRecord)
    .flatMap(({ text, source }) => {
      const clean = item(text);
      return clean && isSourceId(source) && isSupported(clean, source)
        ? [{ text: clean, source }] : [];
    })
    .slice(0, MAX_MATCHES);
  const missing = items(value.missing, MAX_MISSING);
  const questions = items(value.questions, MAX_QUESTIONS);

  // Başlık listelerle çelişemez
  const fit =
    matches.length === 0
      ? "uymuyor"
      : claimed === "uyuyor" && missing.length > matches.length
        ? "kismen"
        : claimed;
  return { fit, matches, missing, questions };
};

export const jobHeadline: Record<JobFit, string> = {
  uyuyor: "Bu ilan yaptığı işlere yakın.",
  kismen: "Kısmen uyuyor. Bir kısmını yapmış, bir kısmını sitede göremedim.",
  uymuyor: "Açık konuşayım: sitedeki işlere bakınca bu ilan ona uymuyor.",
  ilan_degil:
    "Bunu iş ilanına benzetemedim. İlanın görev ve aranan nitelikler kısmını yapıştırın, yeniden bakayım.",
};
