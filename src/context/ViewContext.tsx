import React, { startTransition, useState } from "react";
import { useLocation } from "react-router-dom";
import { ViewContext, type ViewMode } from "./viewContextBase";

// Ziyaretçi henüz görünüm seçmediyse: MAS Bento ile, diğer sayfalar Vizyon ile açılır
const defaultModeFor = (pathname: string): ViewMode =>
  pathname.split("/")[1] === "mas" ? "bento" : "vizyon";

export const ViewProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { pathname } = useLocation();
  // Seçili mod sayfa yenilense de korunsun; seçim yoksa null (sayfanın varsayılanı)
  const [chosenMode, setMode] = useState<ViewMode | null>(() => {
    // ?mod=bento gibi bir bağlantı modu doğrudan açar (paylaşım ve ölçüm için)
    const fromUrl = new URLSearchParams(window.location.search).get("mod");
    if (fromUrl === "vizyon" || fromUrl === "bento" || fromUrl === "zen")
      return fromUrl;
    try {
      const saved = localStorage.getItem("gorunum-modu");
      if (saved === "vizyon" || saved === "bento" || saved === "zen")
        return saved;
    } catch {
      /* depolama kapalı */
    }
    return null;
  });
  const viewMode = chosenMode ?? defaultModeFor(pathname);
  const setViewMode = (mode: ViewMode) => {
    // Mod değişimi tüm sayfayı yeniden çizer; geçiş (transition) olarak
    // işaretlenince React işi parçalara böler, dokunma tepkisi bloke olmaz
    startTransition(() => setMode(mode));
    try {
      localStorage.setItem("gorunum-modu", mode);
    } catch {
      /* depolama kapalı */
    }
  };
  return (
    <ViewContext.Provider value={{ viewMode, setViewMode }}>
      {children}
    </ViewContext.Provider>
  );
};
