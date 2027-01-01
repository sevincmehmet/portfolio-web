import type { ViewMode } from "../../context/viewContextBase";
import { profiles } from "../../data/profiles";
import type { Exchange, JobPosting } from "../agentState";
import type { OwnKeyFailureCode } from "../protocol";
import type { SourceId } from "../sources";
import { agentTheme } from "./agentTheme";
import { JobReportView } from "./JobReportView";
import { SourceLink } from "./SourceLink";
import { ThinkingView } from "./ThinkingView";

const failureText: Record<OwnKeyFailureCode, string> = {
  disabled:
    "Soru sormak ya da ilan karşılaştırmak için kendi Gemini anahtarınızı girmeniz gerekiyor. Turlar anahtarsız da açık.",
  quota:
    "Bugünlük soru hakkı doldu, yarın yine beklerim :) Turlar açık, Mehmet Ali'ye de doğrudan yazabilirsiniz.",
  busy: "Şu an çok soran var, sıra size gelmedi :) Bir dakikaya yeniden deneyin. Beklemek istemezseniz turlar hazır, e-posta da burada.",
  rate_limited:
    "Biraz hızlı gittik :) Bir dakika sonra yeniden sorun, bu arada turlara bakabilirsiniz.",
  invalid: "Bu soruyu alamadım. Daha kısa yazıp yeniden deneyin.",
  timeout:
    "Cevap uzadı, sizi bekletmeyeyim. Yeniden deneyin ya da turlardan birini seçin; Mehmet Ali'ye doğrudan da yazabilirsiniz.",
  failed:
    "Bunu şu an cevaplayamadım, kusura bakmayın. Turlar çalışıyor; Mehmet Ali'ye doğrudan da yazabilirsiniz.",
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

// Çözüm ziyaretçinin elinde; ona iletişim önermek konuyu dağıtır
const fixableByVisitor = new Set<OwnKeyFailureCode>([
  "disabled",
  "invalid",
  "bad_key",
]);

const ContactLinks = ({ view }: { view: ViewMode }) => (
  <div className="flex flex-wrap gap-2">
    {contactLinks.map(({ label, href }) => (
      <a
        key={label}
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex items-center h-11 text-sm transition-colors ${agentTheme[view].link}`}
      >
        {label}
      </a>
    ))}
  </div>
);

const sentText = ({ text, fileName }: JobPosting) =>
  fileName
    ? `${fileName} metni gönderildi`
    : `İlan gönderildi (${text.length.toLocaleString("tr")} karakter)`;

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
    return (
      <ThinkingView
        sentJob={exchange.job && sentText(exchange.job)}
      />
    );

  if (exchange.status === "failed")
    return (
      <div className="space-y-3">
        <p className="text-[0.95rem] leading-relaxed text-white/85">
          {failureText[exchange.code]}
        </p>
        {!fixableByVisitor.has(exchange.code) && <ContactLinks view={view} />}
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

  const { answer, sources, report, outcome, undone } = exchange;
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
      {report && (
        <JobReportView report={report} view={view} onOpenSource={onOpenSource} />
      )}
      {outcome.showsContact && <ContactLinks view={view} />}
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
