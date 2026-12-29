import type { ViewMode } from "../context/viewContextBase.ts";
import { sectionFor, type SectionId } from "./sections.ts";

export type TourTarget =
  | { kind: "top" }
  | { kind: "section"; id: SectionId }
  | { kind: "project"; slug: string };

export interface TourStop {
  target: TourTarget;
  label: string;
  note: string;
}

/** Sayfanın yerine oturması ve göz atmak için */
const LOOK_MS = 2_000;
/** Rahat okuma: saniyede yaklaşık 15 karakter */
const MS_PER_CHARACTER = 66;

export const stopDuration = ({ label, note }: TourStop): number =>
  LOOK_MS + (label.length + note.length) * MS_PER_CHARACTER;

/** Modelin seçtiği bölümlerden tur kurar */
export const sectionTour = (ids: SectionId[], view: ViewMode): TourStop[] => {
  // Bir modda iki durak aynı bölüme düşebilir; orada iki kez durma
  const anchors = ids.map((id) => sectionFor(id, view).anchor);
  return ids
    .filter((_, i) => anchors.indexOf(anchors[i]) === i)
    .map((id) => {
      const { label, tourNote } = sectionFor(id, view);
      return { target: { kind: "section", id }, label, note: tourNote };
    });
};
