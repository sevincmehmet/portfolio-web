import { projectsData, tierOf } from "../data/projectsData.ts";
import type { AgentAction } from "./tools.ts";

// Hazır sorular modele gitmez: anahtar ya da kota olmasa da anında çalışır.
// Cevaplar yine site verisinden kurulur.
export interface Preset {
  question: string;
  answer: string;
  actions: AgentAction[];
}

const agentProject = projectsData.mas.find(
  (project) => project.aiAgent && tierOf(project) === "featured",
);

export const presets: Preset[] = [
  {
    question: "Kısaca gezdir",
    answer: "Kısa tur bu kadar. Merak ettiğinizi yazabilirsiniz.",
    actions: [
      {
        tool: "start_tour",
        args: { stops: ["projeler", "deneyim", "hakkinda", "iletisim"] },
      },
    ],
  },
  ...(agentProject
    ? [
        {
          question: "Agent işini göster",
          answer: `${agentProject.title}: ${agentProject.subtitle}. Nasıl çalıştığı ve kodu bu sayfada.`,
          actions: [
            {
              tool: "open_project" as const,
              args: { slug: agentProject.slug },
            },
          ],
        },
      ]
    : []),
  {
    question: "Nasıl ulaşırım?",
    answer: "En hızlı yol e-posta. CV ve LinkedIn de burada.",
    actions: [{ tool: "show_contact", args: {} }],
  },
];
