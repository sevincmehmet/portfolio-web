import { experienceData } from "../../data/experienceData.ts";
import { projectsData } from "../../data/projectsData.ts";
import type { SourceId } from "../sources.ts";
import { evidenceFor } from "./knowledge.ts";

// Frontend işinin içinde sayılır; site ayrıca yazmıyor diye iddia düşmesin
const IMPLIED = new Set(["HTML", "CSS", "API", "UI", "UX"]);

const siteTech: string[] = [
  ...projectsData.mas.flatMap((project) => project.tech),
  ...(experienceData.mas ?? []).flatMap((job) => job.tech),
].flatMap((name) => name.split(/[\s/()]+/));

const words = (text: string) => text.match(/[A-Za-z][A-Za-z0-9.+#]*/g) ?? [];

/** İlandaki özel adlar: cümle içinde büyük harfle başlayanlar ve kısaltmalar */
const namesIn = (posting: string): string[] => [
  ...[...posting.matchAll(/[a-zçğıöşü,(/] ?([A-Z][A-Za-z0-9.+#]*)/g)].map(
    ([, name]) => name,
  ),
  ...words(posting).filter((word) => /^[A-Z]{3,}$/.test(word)),
];

const normal = (word: string) => word.replace(/[.]+$/, "").toLowerCase();

/**
 * Cümlede geçen her teknoloji, gösterilen kaynakta da geçmeli. Model gerçek bir
 * işi başka işin teknolojisiyle birleştirirse satır burada düşer.
 */
export const claimChecker = (posting: string) => {
  const technologies = new Set(
    [...siteTech.filter((name) => /^[A-Z]/.test(name)), ...namesIn(posting)]
      .filter((name) => !IMPLIED.has(name))
      .map(normal),
  );
  return (claim: string, source: SourceId): boolean => {
    const evidence = evidenceFor(source).toLowerCase();
    return words(claim)
      .map(normal)
      .filter((word) => technologies.has(word))
      .every((word) => evidence.includes(word));
  };
};
