// Paylaşım linki: /mas?tanit=30 ya da /mas?tanit=120. Düğmeyle birlikte inen
// küçük parçada kalsın diye tur metinlerinden ayrı durur.

const linkedSeconds = ["30", "120"] as const;
export type LinkedSeconds = (typeof linkedSeconds)[number];

/** Bilinmeyen değer yok sayılır: site linksiz açılmış gibi davranır */
export const tourFromLink = (search: string): LinkedSeconds | null => {
  const asked = new URLSearchParams(search).get("tanit");
  return linkedSeconds.find((seconds) => seconds === asked) ?? null;
};
