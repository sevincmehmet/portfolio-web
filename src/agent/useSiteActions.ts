import { useCallback, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import type { ViewMode } from "../context/viewContextBase.ts";
import { useView } from "../context/useView.ts";
import { getProject } from "../data/projectsData.ts";
import { layoutSettled } from "./layoutSettled.ts";
import { sectionFor, type SectionId } from "./sections.ts";
import type { AgentAction } from "./tools.ts";
import { sectionTour, type TourStop, type TourTarget } from "./tour.ts";

const HOME = "/mas";
/** Sayfa değişince düzenin oturması için yeterli sessizlik */
const PAGE_QUIET_MS = 200;
/** Mod değişince bölümler sırayla çıkıp girer; en uzun çıkış 0,8 sn */
const VIEW_QUIET_MS = 900;

const viewLabels: Record<ViewMode, string> = {
  vizyon: "Vizyon",
  bento: "Bento",
  zen: "Zen",
};

interface Place {
  path: string;
  scrollY: number;
  view: ViewMode;
}

/** Eylemlerin ekrandaki sonucu: ne yapıldı ve nereye geri dönülür */
export interface Outcome {
  done: string[];
  showsContact: boolean;
  tour: TourStop[];
  cameFrom: Place | null;
}

const isHome = () => window.location.pathname.replace(/\/$/, "") === HOME;

/** Doğrulanmış eylemleri siteye uygular. Site durumuna dokunan tek yer. */
export const useSiteActions = () => {
  const navigate = useNavigate();
  const { viewMode, setViewMode } = useView();

  // Cevap saniyeler sonra gelir; o andaki mod gerekir, sorulduğu andaki değil
  const view = useRef(viewMode);
  const changeView = useRef(setViewMode);
  useEffect(() => {
    view.current = viewMode;
    changeView.current = setViewMode;
  }, [viewMode, setViewMode]);

  // Yeni bir hareket başlayınca bekleyen eski kaydırma boşa düşer
  const latestMove = useRef(0);
  useEffect(
    () => () => {
      latestMove.current = -1;
    },
    [],
  );

  const settleThen = useCallback(
    async (isReady: () => boolean, quietMs: number, scroll: () => void) => {
      const move = ++latestMove.current;
      await layoutSettled(isReady, quietMs);
      if (move === latestMove.current) scroll();
    },
    [],
  );

  const goToSection = useCallback(
    (id: SectionId, targetView = view.current) => {
      const { anchor } = sectionFor(id, targetView);
      const target = () => document.getElementById(anchor);
      // İletişim ekran boyu bir alanın ortasında duruyor; bölümün başına inilirse
      // telefonda içeriği panelin altında kalır
      const scroll = () => {
        const section = target();
        (id === "iletisim"
          ? (section?.firstElementChild ?? section)
          : section
        )?.scrollIntoView();
      };
      if (isHome() && targetView === view.current) {
        latestMove.current++;
        scroll();
        return;
      }
      if (!isHome()) navigate(`${HOME}#${anchor}`);
      void settleThen(
        () => target() !== null,
        targetView === view.current ? PAGE_QUIET_MS : VIEW_QUIET_MS,
        scroll,
      );
    },
    [navigate, settleThen],
  );

  const goTo = useCallback(
    (target: TourTarget) => {
      if (target.kind === "section") return goToSection(target.id);
      latestMove.current++;
      if (target.kind === "project") navigate(`${HOME}/proje/${target.slug}`);
      else if (isHome()) window.scrollTo({ top: 0 });
      else navigate(HOME);
    },
    [goToSection, navigate],
  );

  const perform = useCallback(
    (actions: AgentAction[], readyTour: TourStop[] = []): Outcome => {
      const place: Place = {
        path: window.location.pathname,
        scrollY: window.scrollY,
        view: view.current,
      };
      const done: string[] = [];
      let showsContact = false;
      let tour = readyTour;
      let changed = tour.length > 0;

      // Mod önce: bölümlerin varlığı ve yeri ona bağlı
      const newView = actions.find((a) => a.tool === "change_view")?.args.view;
      const targetView = newView ?? place.view;
      if (newView) {
        if (newView === place.view) {
          done.push(`Zaten ${viewLabels[newView]} görünümündesiniz`);
        } else {
          changeView.current(newView);
          done.push(`Görünümü ${viewLabels[newView]} yaptı`);
          changed = true;
        }
      }

      for (const action of actions) {
        switch (action.tool) {
          case "change_view":
            break;
          case "go_to_section": {
            const { section } = action.args;
            goToSection(section, targetView);
            done.push(
              `${sectionFor(section, targetView).label} bölümüne gitti`,
            );
            changed = true;
            break;
          }
          case "open_project": {
            const { slug } = action.args;
            navigate(`${HOME}/proje/${slug}`);
            done.push(
              `${getProject("mas", slug)?.title ?? slug} projesini açtı`,
            );
            changed = true;
            break;
          }
          case "start_tour": {
            tour = sectionTour(action.args.stops, targetView);
            done.push(`${tour.length} duraklı tur başlattı`);
            changed = true;
            break;
          }
          case "show_contact":
            showsContact = true;
            done.push("İletişim bilgilerini gösterdi");
            break;
        }
      }
      return { done, showsContact, tour, cameFrom: changed ? place : null };
    },
    [goToSection, navigate],
  );

  const goBack = useCallback(
    ({ path, scrollY, view: previousView }: Place) => {
      const viewChanges = previousView !== view.current;
      const pageChanges = path !== window.location.pathname;
      if (viewChanges) changeView.current(previousView);
      if (pageChanges) navigate(path);
      if (!viewChanges && !pageChanges) {
        latestMove.current++;
        window.scrollTo({ top: scrollY });
        return;
      }
      void settleThen(
        () => window.location.pathname === path,
        viewChanges ? VIEW_QUIET_MS : PAGE_QUIET_MS,
        () => window.scrollTo({ top: scrollY, behavior: "instant" }),
      );
    },
    [navigate, settleThen],
  );

  return useMemo(
    () => ({ perform, goBack, goTo }),
    [perform, goBack, goTo],
  );
};
