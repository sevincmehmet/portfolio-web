import type { ViewMode } from "../../context/viewContextBase";
import { modeTheme } from "../../theme/modeTheme";

// Asistanın üç moddaki kılığı. Ortak dil modeTheme'den gelir; burada yalnız
// yüzen yüzeye özgü olanlar var (opak zemin, alan, ilerleme).
interface AgentTheme {
  panel: string;
  title: string;
  /** Yapılan işin satırı */
  step: string;
  preset: string;
  field: string;
  send: string;
  link: string;
  /** Tur ilerlemesinin dolu parçası */
  progress: string;
}

export const agentTheme: Record<ViewMode, AgentTheme> = {
  vizyon: {
    panel:
      "rounded-[1.75rem] bg-[#0e0e14] md:bg-[#0e0e14]/85 md:backdrop-blur-2xl border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.6),0_0_60px_rgba(245,158,11,0.08)] starting:translate-y-3",
    title: "font-semibold tracking-tight text-[#F8F9FA]",
    step: `${modeTheme.vizyon.subCard} pl-4`,
    preset:
      "px-4 rounded-full bg-amber-500/5 border border-amber-500/25 text-amber-400 font-medium hover:bg-amber-500/15",
    field:
      "rounded-full bg-white/[0.05] border border-white/15 focus-within:border-amber-500/60",
    send: "rounded-full bg-amber-500 text-black hover:bg-amber-400",
    link: "px-4 rounded-full border border-white/15 text-white/85 hover:border-amber-500/50",
    progress: "bg-gradient-to-r from-amber-500 to-cyan-400 rounded-full",
  },
  bento: {
    panel:
      "rounded-[1.5rem] bg-[#111] border border-white/[0.12] shadow-[0_24px_60px_rgba(0,0,0,0.65)] starting:scale-[0.98]",
    title: "font-bold tracking-tight text-[#F8F9FA]",
    step: `${modeTheme.bento.subCard} pl-3.5`,
    preset:
      "px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-white/85 font-semibold hover:border-amber-500/50",
    field:
      "rounded-xl bg-white/[0.04] border border-white/[0.12] focus-within:border-amber-500/60",
    send: "rounded-lg bg-white text-black hover:bg-amber-500",
    link: "px-3.5 rounded-xl bg-white/5 border border-white/10 text-white/85 font-semibold hover:border-amber-500/50",
    progress: "bg-amber-500 rounded-sm",
  },
  zen: {
    panel: "bg-[#0A0A0F] border-t border-white/15",
    title: "font-light tracking-wide text-white/90",
    step: "border-t border-white/10",
    preset:
      "mr-5 border-b border-white/20 text-white/75 font-light hover:text-white hover:border-amber-400/70",
    field: "border-b border-white/25 focus-within:border-amber-400/70",
    send: "text-white/80 hover:text-amber-400",
    link: "mr-5 border-b border-white/20 text-white/75 font-light hover:text-white",
    progress: "bg-white/70",
  },
};
