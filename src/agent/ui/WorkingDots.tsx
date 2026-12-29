const delays = ["0s", "0.15s", "0.3s"];

/** Hareketi azaltan ziyaretçide noktalar sabit durur (bkz. index.css) */
export const WorkingDots = () => (
  <span aria-hidden className="flex shrink-0 gap-1.5">
    {delays.map((animationDelay) => (
      <span
        key={animationDelay}
        className="size-2.5 rounded-full bg-amber-500 animate-bounce"
        style={{ animationDelay }}
      />
    ))}
  </span>
);
