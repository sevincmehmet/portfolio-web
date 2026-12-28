import { useEffect, type RefObject } from "react";

/**
 * Ekran klavyesi açılınca "fixed" öğeler arkasında kalır. Klavyenin kapladığı
 * yükseklik doğrudan CSS değişkenine yazılır; React çizimi tetiklenmez.
 */
export const useKeyboardInset = (element: RefObject<HTMLElement | null>) => {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      const covered =
        window.innerHeight - viewport.height - viewport.offsetTop;
      // İki parmakla yakınlaştırma da görünür alanı küçültür; o klavye değil
      const inset = viewport.scale === 1 ? Math.max(0, covered) : 0;
      element.current?.style.setProperty("--keyboard", `${inset}px`);
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, [element]);
};
