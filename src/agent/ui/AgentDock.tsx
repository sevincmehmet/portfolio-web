import {
  lazy,
  Suspense,
  useRef,
  useState,
  type ComponentType,
} from "react";
import { flushSync } from "react-dom";
import { matchPath, useLocation } from "react-router-dom";
import { useView } from "../../context/useView";
import type { ViewMode } from "../../context/viewContextBase";
import { useHideOnScrollDown } from "../../hooks/useHideOnScrollDown";
import { PointerIcon } from "./icons";

// İlk JS'te yalnız bu düğme var; panel ve agent kodu niyet görülünce iner.
const importPanel = () => import("./AgentPanel");
const AgentPanel = lazy<ComponentType<{ onClose: () => void }>>(() =>
  importPanel()
    .then((m) => ({ default: m.AgentPanel }))
    // Yeni yayından sonra eski parça sunucuda olmayabilir; site ayakta kalsın
    .catch(() => ({ default: () => null })),
);
const preload = () => void importPanel().catch(() => undefined);

const launcherStyle: Record<ViewMode, string> = {
  vizyon:
    "rounded-full bg-[#0e0e14]/90 md:bg-[#0e0e14]/70 md:backdrop-blur-xl border border-white/15 text-white/85 hover:border-amber-500/50 shadow-[0_12px_40px_rgba(245,158,11,0.16)]",
  bento:
    "rounded-2xl bg-[#111] border border-white/[0.12] text-white/85 font-bold hover:border-amber-500/50 shadow-[0_18px_40px_rgba(0,0,0,0.55)]",
  zen: "bg-[#0A0A0F]/90 border-b border-white/25 text-white/75 font-light tracking-wide hover:text-white hover:border-amber-400/70",
};

const Launcher = () => {
  const { viewMode } = useView();
  const scrolledAway = useHideOnScrollDown();
  const [open, setOpen] = useState(false);
  // Klavye odağı buradayken kaydırma düğmeyi gizlemesin
  const [focused, setFocused] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const hidden = scrolledAway && !focused;

  const close = () => {
    // Gizli (inert) düğme odak alamaz: önce göster, sonra odağı geri ver
    flushSync(() => {
      setOpen(false);
      setFocused(true);
    });
    button.current?.focus({ preventScroll: true });
  };

  if (open)
    return (
      <Suspense fallback={null}>
        <AgentPanel onClose={close} />
      </Suspense>
    );

  return (
    <button
      ref={button}
      type="button"
      onClick={() => setOpen(true)}
      onPointerEnter={preload}
      onFocus={(event) => {
        // Dokunuşla gelen odak sayılmaz, yoksa düğme içeriğin üstünde asılı kalır
        setFocused(event.currentTarget.matches(":focus-visible"));
        preload();
      }}
      onBlur={() => setFocused(false)}
      inert={hidden}
      className={`fixed right-3 bottom-[calc(env(safe-area-inset-bottom)+5rem)] md:right-6 md:bottom-28 lg:bottom-8 z-[997] flex items-center gap-2.5 h-12 px-4 text-sm transition-[opacity,translate,border-color,color] duration-300 ${launcherStyle[viewMode]} ${hidden ? "opacity-0 translate-y-4" : ""}`}
    >
      <span className="text-amber-500">
        <PointerIcon />
      </span>
      Bana sor
    </button>
  );
};

/** Yalnız /mas ve /mas/proje/*: diğer sayfalarda hiçbir şey çizilmez, inmez */
export const AgentDock = () => {
  const { pathname } = useLocation();
  const isMasPage =
    matchPath("/mas", pathname) ?? matchPath("/mas/proje/:slug", pathname);
  return isMasPage ? <Launcher /> : null;
};
