import { useEffect, useState } from "react";

/** Bundan sonra beklemenin uzadığını söylemek susmaktan iyi */
const SLOW_AFTER_MS = 6_000;

interface ThinkingViewProps {
  /** Doluysa soru değil ilan bekleniyor: ne gönderildiğini gösterir */
  sentJob: string | null;
}

// Yalnız gerçekten bilineni söyler: adım adım ilerleme ya da yüzde yok.
export const ThinkingView = ({ sentJob }: ThinkingViewProps) => {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, []);

  const working = sentJob
    ? "İlanı okuyorum, işleriyle karşılaştırıyorum…"
    : "Düşünüyorum…";
  const stillWorking = sentJob
    ? "Biraz uzadı, hâlâ karşılaştırıyorum…"
    : "Biraz uzadı, hâlâ bakıyorum…";

  return (
    <div className="space-y-3">
      {sentJob && (
        <p className="w-fit max-w-full ml-auto px-3.5 py-2 rounded-2xl bg-white/10 text-sm text-white/85 [overflow-wrap:anywhere]">
          {sentJob}
        </p>
      )}
      <p className="flex items-center gap-3 min-h-11 text-[0.95rem] leading-snug text-white">
        <span aria-hidden className="flex shrink-0 gap-1.5">
          {["0s", "0.15s", "0.3s"].map((delay) => (
            <span
              key={delay}
              className="size-2.5 rounded-full bg-amber-500 animate-bounce"
              style={{ animationDelay: delay }}
            />
          ))}
        </span>
        {slow ? stillWorking : working}
      </p>
    </div>
  );
};
