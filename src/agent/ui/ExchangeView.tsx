import type { ViewMode } from "../../context/viewContextBase";
import { profiles } from "../../data/profiles";
import type { Exchange } from "../agentState";
import type { OwnKeyFailureCode } from "../protocol";
import type { SourceId } from "../sources";
import { agentTheme } from "./agentTheme";
import { JobReportView } from "./JobReportView";
import { SourceLink } from "./SourceLink";

const failureText: Record<OwnKeyFailureCode, string> = {
  disabled:
    "Serbest sorular şu an kapalı. Hazır sorular çalışıyor; gerisi için e-posta en hızlısı.",
  quota:
    "Bugünkü soru hakkı doldu. Hazır sorular çalışmaya devam ediyor; yarın yine sorabilirsiniz.",
  rate_limited:
    "Peş peşe çok soru geldi. Bir dakika sonra yeniden deneyin ya da hazır sorulardan seçin.",
  invalid: "Bu soruyu alamadım. Daha kısa yazıp yeniden deneyin.",
  timeout: "Cevap çok uzadı, bekletmeyeyim. Yeniden deneyin ya da hazır sorulardan seçin.",
  failed: "Şu an cevap veremiyorum. Hazır sorular çalışıyor.",
  bad_key:
    "Google bu anahtarı kabul etmedi, ben de sildim. Kontrol edip yeniden girebilirsiniz.",
  own_quota:
    "Google, anahtarınızın kotasının dolduğunu söylüyor. Biraz sonra yeniden deneyin.",
};

// Ziyaretçinin kendi anahtarının işe yarayacağı durumlar
const keyHelps = new Set<OwnKeyFailureCode>(["disabled", "quota", "bad_key"]);

const { mas } = profiles;
const contactLinks = [
  { label: "E-posta", href: `mailto:${mas.email}` },
  ...(mas.cvUrl ? [{ label: "CV", href: mas.cvUrl }] : []),
  { label: "LinkedIn", href: mas.linkedin },
];

interface ExchangeViewProps {
  exchange: Exchange;
  view: ViewMode;
  onUndo: () => void;
  onEnterKey: () => void;
  onOpenSource: (source: SourceId) => void;
}

export const ExchangeView = ({
  exchange,
  view,
  onUndo,
  onEnterKey,
  onOpenSource,
}: ExchangeViewProps) => {
  const theme = agentTheme[view];

  if (exchange.status === "thinking")
    return <p className="text-[0.95rem] text-white/60 animate-pulse">Bakıyor…</p>;

  if (exchange.status === "failed")
    return (
      <div className="space-y-3">
        <p className="text-[0.95rem] leading-relaxed text-white/85">
          {failureText[exchange.code]}
        </p>
        {keyHelps.has(exchange.code) && (
          <button
            type="button"
            onClick={onEnterKey}
            className={`h-11 text-sm transition-colors ${theme.link}`}
          >
            Kendi Gemini anahtarınızla sorun
          </button>
        )}
      </div>
    );

  const { answer, sources, job, outcome, undone } = exchange;
  const stepText = undone
    ? "Eski yerinize döndünüz"
    : outcome.tour.length > 0
      ? "Tur bitti"
      : outcome.done.join(" · ");
  return (
    <div className="space-y-3">
      <p className="text-[0.95rem] leading-relaxed text-white/85 whitespace-pre-line [overflow-wrap:anywhere]">
        {answer}
      </p>
      {sources.length > 0 && (
        <p className="flex flex-wrap items-baseline gap-x-3 gap-y-4 text-[0.8rem] text-white/60">
          Kaynak:
          {sources.map((source) => (
            <SourceLink
              key={source}
              source={source}
              view={view}
              onOpen={onOpenSource}
            />
          ))}
        </p>
      )}
      {job && (
        <JobReportView report={job} view={view} onOpenSource={onOpenSource} />
      )}
      {outcome.showsContact && (
        <div className="flex flex-wrap gap-2">
          {contactLinks.map(({ label, href }) => (
            <a
              key={label}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center h-11 text-sm transition-colors ${theme.link}`}
            >
              {label}
            </a>
          ))}
        </div>
      )}
      {outcome.done.length > 0 && (
        <div
          className={`flex items-center justify-between gap-3 min-h-11 ${theme.step}`}
        >
          <p className="py-2 text-[0.8rem] leading-snug text-white/65">
            {stepText}
          </p>
          {outcome.cameFrom && !undone && (
            <button
              type="button"
              onClick={onUndo}
              className="shrink-0 h-11 px-3 text-[0.8rem] font-semibold text-amber-400 hover:text-amber-300 transition-colors"
            >
              Geri dön
            </button>
          )}
        </div>
      )}
    </div>
  );
};
