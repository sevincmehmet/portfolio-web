import { useEffect, useEffectEvent, useState } from "react";
import type { ViewMode } from "../../context/viewContextBase";
import { stopDuration, type TourStop, type TourTarget } from "../tour";
import { agentTheme } from "./agentTheme";

const SCROLL_KEYS = new Set([
  "ArrowUp",
  "ArrowDown",
  "PageUp",
  "PageDown",
  "Home",
  "End",
  " ",
  "Escape",
]);

const isInside = (target: EventTarget | null, selector: string) =>
  target instanceof Element && target.closest(selector) !== null;

interface TourBarProps {
  stops: TourStop[];
  view: ViewMode;
  goTo: (target: TourTarget) => void;
  onEnd: () => void;
}

export const TourBar = ({ stops, view, goTo, onEnd }: TourBarProps) => {
  const [index, setIndex] = useState(0);
  const isLast = index === stops.length - 1;
  const { label, note } = stops[index];
  const duration = stopDuration(stops[index]);
  const theme = agentTheme[view];

  const advance = () => (isLast ? onEnd() : setIndex(index + 1));
  const visit = useEffectEvent(() => goTo(stops[index].target));
  const onTimeout = useEffectEvent(advance);
  const stop = useEffectEvent(onEnd);

  useEffect(() => {
    visit();
    // Hareketi azaltan ziyaretçide sayfa kendiliğinden ilerlemez, "Sonraki" var
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => onTimeout(), duration);
    return () => window.clearTimeout(timer);
  }, [index, duration]);

  // Turun kaydırması da "scroll" olayı üretir; bu yüzden ziyaretçinin eli
  // (tekerlek, dokunma, tuş, kaydırma çubuğu) doğrudan dinlenir.
  useEffect(() => {
    const listeners = new AbortController();
    const options = { passive: true, signal: listeners.signal };
    window.addEventListener("wheel", () => stop(), options);
    window.addEventListener("touchmove", () => stop(), options);
    window.addEventListener(
      "pointerdown",
      (event) => {
        if (!isInside(event.target, "[data-agent]")) stop();
      },
      options,
    );
    window.addEventListener(
      "keydown",
      (event) => {
        // Düğmedeki boşluk tuşu kaydırma değil, basmadır
        const presses = event.key === " " && isInside(event.target, "button");
        if (SCROLL_KEYS.has(event.key) && !presses) stop();
      },
      options,
    );
    return () => listeners.abort();
  }, []);

  return (
    <div className="space-y-2.5">
      <div className="flex gap-1.5" aria-hidden>
        {stops.map((stop, i) => (
          <span
            key={stop.label}
            className={`h-1 flex-1 transition-colors duration-500 ${i <= index ? theme.progress : "bg-white/10"}`}
          />
        ))}
      </div>
      <p role="status" className="text-sm leading-relaxed text-white/70">
        <span className="text-white">
          {index + 1}/{stops.length} {label}.
        </span>{" "}
        {note}
      </p>
      <div className="flex gap-2">
        {!isLast && (
          <button
            type="button"
            onClick={advance}
            className={`h-11 text-sm transition-colors ${theme.link}`}
          >
            Sonraki
          </button>
        )}
        <button
          type="button"
          onClick={onEnd}
          className={`h-11 text-sm transition-colors ${theme.link}`}
        >
          {isLast ? "Bitir" : "Durdur"}
        </button>
      </div>
    </div>
  );
};
