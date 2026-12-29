import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ComponentType,
} from "react";
import { useView } from "../../context/useView";
import type { JobPosting } from "../agentState";
import { JOB_BUTTON, JOB_QUESTION, presets } from "../presets";
import type { LinkedSeconds } from "../tourLink";
import { useAgent } from "../useAgent";
import { sourceTarget } from "../sources";
import { agentTheme } from "./agentTheme";
import { Composer } from "./Composer";
import { ExchangeView } from "./ExchangeView";
import { JobForm } from "./JobForm";
import { CloseIcon } from "./icons";
import type { OwnKeyFormProps } from "./OwnKeyForm";
import { TourBar } from "./TourBar";
import { useKeyboardInset } from "./useKeyboardInset";

const OwnKeyForm = lazy<ComponentType<OwnKeyFormProps>>(() =>
  import("./OwnKeyForm")
    .then((m) => ({ default: m.OwnKeyForm }))
    .catch(() => ({ default: OwnKeyUnavailable })),
);

const OwnKeyUnavailable = () => (
  <p role="alert" className="text-sm text-white/75">
    Bu bölüm yüklenemedi. Sayfayı yenileyip yeniden deneyin.
  </p>
);

export interface AgentPanelProps {
  /** Paylaşım linkinin istediği tur */
  linkedTour: LinkedSeconds | null;
  ownKey: string | null;
  onOwnKeyChange: (key: string | null) => void;
  onClose: () => void;
}

// Diyalog değil, sayfanın yanında duran bir bölge: asistan sayfayı oynatırken
// arkadaki içerik görünür ve kullanılabilir kalmalı.
export const AgentPanel = ({
  linkedTour,
  ownKey,
  onOwnKeyChange,
  onClose,
}: AgentPanelProps) => {
  const { viewMode } = useView();
  const {
    exchange,
    ask,
    compareJob,
    retryWithKey,
    runPreset,
    cancel,
    undo,
    endTour,
    goTo,
  } = useAgent({ value: ownKey, onRejected: () => onOwnKeyChange(null) });
  const [enteringKey, setEnteringKey] = useState(false);
  /** Açıksa formun ilk içeriği, kapalıysa null */
  const [jobDraft, setJobDraft] = useState<JobPosting | null>(null);
  const panel = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const theme = agentTheme[viewMode];
  useKeyboardInset(panel);

  const invitation = exchange
    ? undefined
    : presets.find(({ link }) => link && link === linkedTour);

  useEffect(() => {
    // Dokunmatikte alana odaklanmak klavyeyi açıp hazır soruları kapatırdı
    const hasKeyboard = window.matchMedia("(pointer: fine)").matches;
    (hasKeyboard ? input : panel).current?.focus({ preventScroll: true });
  }, []);

  const touring = exchange?.status === "answered" && exchange.touring;
  const thinking = exchange?.status === "thinking";

  const conversation = useRef<HTMLDivElement>(null);
  // Uzun bir cevabın altından yeni soru sorulduysa gösterge yukarıda kalmasın
  useEffect(() => {
    conversation.current?.scrollTo({ top: 0 });
  }, [exchange?.status]);

  const stopWaiting = () => {
    // Vazgeçen ziyaretçi ilanını yeniden aramasın
    if (exchange?.status === "thinking") setJobDraft(exchange.job);
    cancel();
  };

  // Basılan düğme kaybolunca (tur başlar, "Geri dön" gider) odak sayfanın
  // başına düşer; klavyeyle gezen kişi yerini kaybetmesin
  useEffect(() => {
    if (document.activeElement === document.body)
      panel.current?.focus({ preventScroll: true });
  }, [exchange, enteringKey, ownKey, jobDraft]);

  const startWithKey = (key: string) => {
    onOwnKeyChange(key);
    setEnteringKey(false);
    // Kota ya da kapalı mesajından gelindiyse yarım kalan soruyu sürdür
    retryWithKey(key);
  };

  const openJobForm = () =>
    setJobDraft(
      (exchange?.status === "failed" ? exchange.job : null) ?? {
        text: "",
        fileName: null,
      },
    );

  // Turlar, sonra ilan, en sonda iletişim
  const presetButtons = presets.filter((preset) => preset !== invitation).map((preset) => ({
    label: preset.question,
    run: () => runPreset(preset),
  }));
  const quickButtons = [
    ...presetButtons.slice(0, -1),
    { label: JOB_BUTTON, run: openJobForm },
    ...presetButtons.slice(-1),
  ];

  return (
    <aside
      ref={panel}
      data-agent
      tabIndex={-1}
      aria-label="Site asistanı"
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
      className={`fixed z-[997] inset-x-2 bottom-[max(calc(env(safe-area-inset-bottom)+5rem),calc(var(--keyboard,0px)+0.5rem))] max-h-[calc(100dvh-var(--keyboard,0px)-7rem)] md:left-auto md:right-6 md:w-[24rem] md:bottom-28 xl:bottom-8 md:max-h-[calc(100dvh-14rem)] flex flex-col gap-3 p-4 pt-2 text-white !outline-none transition-[opacity,translate,scale] duration-300 starting:opacity-0 ${theme.panel}`}
    >
      <header className="flex items-center justify-between gap-3">
        <h2 className={`min-w-0 text-[0.95rem] truncate ${theme.title}`}>
          {jobDraft !== null
            ? JOB_QUESTION
            : (exchange?.question ?? "Size ne göstereyim?")}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Asistanı kapat"
          className="grid place-items-center size-11 -mr-2 text-white/60 hover:text-white transition-colors"
        >
          <CloseIcon />
        </button>
      </header>

      {touring ? (
        // Turda panel küçülür: gösterilen bölüm görünür kalsın
        <TourBar
          stops={exchange.outcome.tour}
          view={viewMode}
          goTo={goTo}
          onEnd={endTour}
        />
      ) : enteringKey ? (
        <Suspense fallback={null}>
          <OwnKeyForm
            view={viewMode}
            onUse={startWithKey}
            onCancel={() => setEnteringKey(false)}
          />
        </Suspense>
      ) : jobDraft !== null ? (
        <JobForm
          view={viewMode}
          initial={jobDraft}
          onCompare={(job) => {
            setJobDraft(null);
            compareJob(job);
          }}
          onCancel={() => setJobDraft(null)}
        />
      ) : (
        <>
          {/* Canlı bölge yerinde durur, içi değişir: ekran okuyucu ancak böyle duyurur */}
          <div
            ref={conversation}
            role="status"
            className="min-h-0 overflow-y-auto empty:hidden"
          >
            {exchange && (
              <ExchangeView
                exchange={exchange}
                view={viewMode}
                onUndo={undo}
                onEnterKey={() => setEnteringKey(true)}
                onOpenSource={(source) => goTo(sourceTarget(source))}
              />
            )}
          </div>

          {invitation && (
            <div className="space-y-3">
              <p className="text-[0.95rem] leading-relaxed text-white/85">
                Hoş geldiniz. Mehmet Ali'yi{" "}
                {linkedTour === "30" ? "30 saniyede" : "2 dakikada"} tanıtayım
                mı? İstediğiniz an durdurursunuz.
              </p>
              <button
                type="button"
                onClick={() => runPreset(invitation)}
                className={`w-full h-13 text-base font-semibold transition-colors ${theme.send}`}
              >
                Turu başlat
              </button>
            </div>
          )}

          {/* Beklerken gizli: geri gelen düğmeler hiçbir şey olmamış izlenimi verir */}
          <ul
            aria-label="Hazır sorular"
            hidden={thinking}
            className={`[&[hidden]]:hidden flex gap-2 shrink-0 md:flex-wrap ${exchange?.status === "answered" ? "overflow-x-auto [scrollbar-width:none] -mx-4 px-4" : "flex-wrap"}`}
          >
            {quickButtons.map(({ label, run }) => (
              <li key={label} className="shrink-0">
                <button
                  type="button"
                  onClick={run}
                  className={`h-11 text-sm whitespace-nowrap transition-colors ${theme.preset}`}
                >
                  {label}
                </button>
              </li>
            ))}
          </ul>

          <Composer
            view={viewMode}
            busy={thinking}
            inputRef={input}
            onAsk={ask}
            onLongPaste={(text) => setJobDraft({ text, fileName: null })}
            onCancel={stopWaiting}
          />
          <div className="text-[0.7rem] leading-snug text-white/55">
            <p>
              Yazdığınızı yapay zeka cevaplar ve bunun için Google'ın modeline
              gönderilir. Yanılabilir.
            </p>
            {ownKey && "Kendi anahtarınızla soruyorsunuz. "}
            <button
              type="button"
              onClick={() =>
                ownKey ? onOwnKeyChange(null) : setEnteringKey(true)
              }
              className="h-11 -mb-3 underline underline-offset-4 decoration-white/25 hover:text-white transition-colors"
            >
              {ownKey ? "Anahtarı sil" : "Kendi Gemini anahtarınızı kullanın"}
            </button>
          </div>
        </>
      )}
    </aside>
  );
};
