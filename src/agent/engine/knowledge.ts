import { aboutData } from "../../data/aboutData.ts";
import {
  educationLine,
  experienceData,
  volunteeringLine,
} from "../../data/experienceData.ts";
import { profiles } from "../../data/profiles.ts";
import { projectsData, type Project } from "../../data/projectsData.ts";
import type { SourceId } from "../sources.ts";

// Modelin bildiği her şey sitenin kendi verisinden türetilir: site güncellenince
// asistan da güncellenir. Yalnız "mas" okunur; "das" verisi buraya hiç girmez.

const lines = (items: (string | false | undefined)[]) =>
  items.filter(Boolean).join("\n");

const projectText = (project: Project) =>
  lines([
    `### ${project.title} (slug: ${project.slug})`,
    project.subtitle,
    project.kind && `Tür: ${project.kind}`,
    project.role && `Rol: ${project.role}`,
    project.period && `Dönem: ${project.period}`,
    project.status && `Durum: ${project.status}`,
    project.live && `Canlı: ${project.live.host} (${project.live.years ?? ""})`,
    project.aiBuilt && "Claude Code ile geliştirildi.",
    project.handBuilt && "Elle yazılmaya başlandı, sonra AI destekli sürdü.",
    project.internal && "Şirket içi proje: kod ve ekran görüntüsü paylaşılamaz.",
    project.problem && `Problem: ${project.problem}`,
    `Anlatım: ${project.longDesc}`,
    `Özellikler: ${project.features.join("; ")}`,
    `Teknolojiler: ${project.tech.join(", ")}`,
    project.links.length > 0 &&
      `Bağlantılar: ${project.links.map((link) => link.label).join(", ")}`,
  ]);

type Job = NonNullable<typeof experienceData.mas>[number];

const jobText = (job: Job) =>
  lines([
    `### ${job.company} — ${job.role}`,
    [job.period, job.duration, job.type].filter(Boolean).join(" · "),
    job.summary,
    `Teknolojiler: ${job.tech.join(", ")}`,
    ...job.items.map((item) => `- ${item.title}: ${item.desc}`),
  ]);

const profileText = () => {
  const profile = profiles.mas;
  const about = aboutData.mas;
  return lines([
    `${profile.fullName}, ${profile.role}`,
    profile.tagline,
    profile.location && `Konum ve çalışma tercihi: ${profile.location}`,
    profile.now && `Şu an: ${profile.now.text}`,
    about.vizyon.description,
    about.vizyon.stats.map((s) => `${s.label}: ${s.value}`).join("; "),
    `Eğitim: ${educationLine}`,
    `Gönüllülük: ${volunteeringLine.mas}`,
    `${about.bento.uiux.title}: ${about.bento.uiux.desc}`,
  ]);
};

export const buildKnowledge = (): string =>
  [
    "## Profil",
    profileText(),
    "## Kariyer",
    ...(experienceData.mas ?? []).map(jobText),
    "## Projeler",
    ...projectsData.mas.map(projectText),
  ].join("\n\n");

/** Bir kaynağın gerçekten söyledikleri: iddia bununla karşılaştırılır */
export const evidenceFor = (source: SourceId): string => {
  const jobs = experienceData.mas ?? [];
  const project = projectsData.mas.find(({ slug }) => slug === source);
  if (project)
    return [
      projectText(project),
      // Şirket projesinin teknolojileri kariyer kaydında da geçer
      ...jobs
        .filter(({ company }) =>
          `${project.title} ${project.role}`.includes(company),
        )
        .map(jobText),
    ].join("\n");
  return source === "deneyim" ? jobs.map(jobText).join("\n") : profileText();
};
