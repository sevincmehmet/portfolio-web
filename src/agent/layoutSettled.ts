const GIVE_UP_MS = 2_500;

/**
 * Hedef sayfada göründükten ve sayfa boyu bir süre değişmedikten sonra çözülür.
 * Sayfa geçişi ve mod animasyonu bitmeden kaydırılırsa yanlış yere inilir.
 */
export const layoutSettled = (
  isReady: () => boolean,
  quietMs: number,
): Promise<void> =>
  new Promise((resolve) => {
    const start = performance.now();
    let height = -1;
    let quietSince = start;
    const check = (now: number) => {
      const current = document.documentElement.scrollHeight;
      if (current !== height || !isReady()) {
        height = current;
        quietSince = now;
      }
      if (now - quietSince >= quietMs || now - start >= GIVE_UP_MS) resolve();
      else requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  });
