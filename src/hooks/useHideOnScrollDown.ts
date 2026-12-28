import { useEffect, useRef, useState } from "react";

// Aşağı kaydırırken gizlenir (içeriğin üstüne binmesin), yukarı kaydırınca,
// sayfanın başında ve sonunda yeniden görünür.
export const useHideOnScrollDown = () => {
  const [hidden, setHidden] = useState(false);
  const lastY = useRef(0);

  useEffect(() => {
    lastY.current = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const nearTop = y < 200;
      const nearBottom =
        window.innerHeight + y >= document.documentElement.scrollHeight - 160;
      const delta = y - lastY.current;
      if (nearTop || nearBottom) setHidden(false);
      else if (delta > 8) setHidden(true);
      else if (delta < -8) setHidden(false);
      if (Math.abs(delta) > 8) lastY.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return hidden;
};
