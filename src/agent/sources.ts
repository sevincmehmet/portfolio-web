import type { ViewMode } from "../context/viewContextBase.ts";
import { getProject } from "../data/projectsData.ts";
import { sectionFor } from "./sections.ts";
import { projectSlugs } from "./tools.ts";
import type { TourTarget } from "./tour.ts";

// Cevabın dayanabileceği yerler. Model yalnız bu kimliklerden seçebilir;
// listede olmayan her şey ekrana çıkmadan düşer.

const sectionSources = ["deneyim", "hakkinda"] as const;
type SectionSource = (typeof sectionSources)[number];

/** Doğrulanmış kaynak kimliği: proje slug'ı ya da bölüm */
export type SourceId = string & { readonly __source: unique symbol };

export const sourceIds: readonly string[] = [...projectSlugs, ...sectionSources];

export const isSourceId = (value: unknown): value is SourceId =>
  typeof value === "string" && sourceIds.includes(value);

const isSection = (id: string): id is SectionSource =>
  sectionSources.some((section) => section === id);

export const MAX_SOURCES = 2;

/** Bilinmeyen kimlikler ve tekrarlar düşer */
export const parseSources = (value: unknown): SourceId[] =>
  [...new Set((Array.isArray(value) ? value : []).filter(isSourceId))].slice(
    0,
    MAX_SOURCES,
  );

export const sourceTarget = (id: SourceId): TourTarget =>
  isSection(id) ? { kind: "section", id } : { kind: "project", slug: id };

export const sourceLabel = (id: SourceId, view: ViewMode): string =>
  isSection(id)
    ? sectionFor(id, view).label
    : (getProject("mas", id)?.title ?? id);
