import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Tarayıcıya giden dosyalarda sunucuya ait hiçbir iz olmamalı: anahtarın
// kendisi, bilinen anahtar biçimleri ya da sunucu kodunun içeri sızdığını
// gösteren işaretler. (Agent döngüsü ve model uç noktası bunlardan değil:
// kendi anahtarını giren ziyaretçi için tarayıcıda da çalışırlar.)
const FORBIDDEN: [string, RegExp][] = [
  ["Google API anahtarı", /AIza[\w-]{35}/],
  ["ortam değişkeni adı", /ASISTAN_GEMINI_KEY/],
  ["sunucu sayacı", /asistan-sayac/],
];

export const findLeaks = (content: string, key?: string): string[] => [
  ...FORBIDDEN.filter(([, pattern]) => pattern.test(content)).map(
    ([label]) => label,
  ),
  ...(key && content.includes(key) ? ["anahtarın kendisi"] : []),
];

/** Sızıntı varsa hata fırlatır, build durur */
export const assertNoSecrets = (dist: string, key?: string) => {
  const files = readdirSync(dist, { recursive: true, encoding: "utf8" });
  for (const file of files.filter((name) => /\.(js|css|html|map|json)$/.test(name))) {
    const leaks = findLeaks(readFileSync(join(dist, file), "utf8"), key);
    if (leaks.length)
      throw new Error(`dist/${file} içinde sunucu bilgisi var: ${leaks.join(", ")}`);
  }
};
