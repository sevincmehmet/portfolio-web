import { useEffect, useRef } from "react";
import { useView } from "../../context/useView";
import { presets } from "../presets";
import { useAgent } from "../useAgent";
import { agentTheme } from "./agentTheme";
import { Composer } from "./Composer";
import { ExchangeView } from "./ExchangeView";
import { CloseIcon } from "./icons";
import { TourBar } from "./TourBar";
import { useKeyboardInset } from "./useKeyboardInset";

// Diyalog değil, sayfanın yanında duran bir bölge: asistan sayfayı oynatırken
// arkadaki içerik görünür ve kullanılabilir kalmalı.
export const AgentPanel = ({ onClose }: { onClose: () => void }) => {
  const { viewMode } = useView();
  const { exchange, ask, runPreset, cancel, undo, endTour, goToSection } =
    useAgent();
  const panel = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const theme = agentTheme[viewMode];
  useKeyboardInset(panel);

  useEffect(() => {
    // Dokunmatikte alana odaklanmak klavyeyi açıp hazır soruları kapatırdı
    const hasKeyboard = window.matchMedia("(pointer: fine)").matches;
    (hasKeyboard ? input : panel).current?.focus({ preventScroll: true });
  }, []);

  const touring = exchange?.status === "answered" && exchange.touring;

  // Basılan düğme kaybolunca (tur başlar, "Geri dön" gider) odak sayfanın
  // başına düşer; klavyeyle gezen kişi yerini kaybetmesin
  useEffect(() => {
    if (document.activeElement === document.body)
      panel.current?.focus({ preventScroll: true });
  }, [exchange]);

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
          {exchange?.question ?? "Size ne göstereyim?"}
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
          goTo={goToSection}
          onEnd={endTour}
        />
      ) : (
        <>
          {/* Canlı bölge yerinde durur, içi değişir: ekran okuyucu ancak böyle duyurur */}
          <div role="status" className="min-h-0 overflow-y-auto empty:hidden">
            {exchange && (
              <ExchangeView exchange={exchange} view={viewMode} onUndo={undo} />
            )}
          </div>

          <ul
            aria-label="Hazır sorular"
            className={`flex gap-2 shrink-0 md:flex-wrap ${exchange?.status === "answered" ? "overflow-x-auto [scrollbar-width:none] -mx-4 px-4" : "flex-wrap"}`}
          >
            {presets.map((preset) => (
              <li key={preset.question} className="shrink-0">
                <button
                  type="button"
                  onClick={() => runPreset(preset)}
                  className={`h-11 text-sm whitespace-nowrap transition-colors ${theme.preset}`}
                >
                  {preset.question}
                </button>
              </li>
            ))}
          </ul>

          <Composer
            view={viewMode}
            busy={exchange?.status === "thinking"}
            inputRef={input}
            onAsk={ask}
            onCancel={cancel}
          />
          <p className="text-[0.7rem] leading-snug text-white/55">
            Yazdığınızı yapay zeka cevaplar ve bunun için Google'ın modeline
            gönderilir. Yanılabilir.
          </p>
        </>
      )}
    </aside>
  );
};
