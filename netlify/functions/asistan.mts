import { getStore } from "@netlify/blobs";
import type { Config, Context } from "@netlify/functions";
import { geminiSessions } from "../../server/gemini.ts";
import { createHandler } from "../../server/handler.ts";
import { admit, type CounterStore } from "../../server/usageLimit.ts";

const DEFAULT_DAILY_LIMIT = 100;
const VISITOR_DAILY_LIMIT = 20;

// Ad bilerek GEMINI_API_KEY değil: Netlify AI Gateway o adı kendiliğinden
// doldurur; asistan ancak sahibi anahtar koyunca açılsın.
const apiKey = process.env.ASISTAN_GEMINI_KEY;
const dailyLimit = Number(process.env.ASISTAN_GUNLUK_SINIR);

const blobCounter = (): CounterStore => {
  const store = getStore({ name: "asistan-sayac", consistency: "strong" });
  return {
    async read(key) {
      const entry = await store.getWithMetadata(key, { type: "json" });
      if (!entry) return null;
      if (!entry.etag) throw new Error("Sayaç sürümü okunamadı");
      return { value: entry.data, etag: entry.etag };
    },
    async write(key, value, etag) {
      const { modified } = await store.setJSON(
        key,
        value,
        etag ? { onlyIfMatch: etag } : { onlyIfNew: true },
      );
      return modified;
    },
    async removeExcept(key) {
      const { blobs } = await store.list();
      await Promise.all(
        blobs.filter((b) => b.key !== key).map((b) => store.delete(b.key)),
      );
    },
  };
};

const handle = createHandler({
  startSession: apiKey
    ? geminiSessions({ apiKey, model: process.env.ASISTAN_MODEL || undefined })
    : null,
  admit: (ip) =>
    admit(blobCounter(), ip, {
      perDay: dailyLimit > 0 ? dailyLimit : DEFAULT_DAILY_LIMIT,
      perVisitor: VISITOR_DAILY_LIMIT,
    }),
});

export default (request: Request, context: Context) =>
  handle(request, context.ip);

export const config: Config = {
  path: "/api/asistan",
  method: "POST",
  // Fonksiyon hiç çalışmadan, Netlify'ın kenarında uygulanır
  rateLimit: {
    windowLimit: 8,
    windowSize: 60,
    aggregateBy: ["ip", "domain"],
  },
};
