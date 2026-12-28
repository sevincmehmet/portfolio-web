import type { IncomingMessage, ServerResponse } from "node:http";
import { text } from "node:stream/consumers";
import type { Connect, Plugin } from "vite";
import { AGENT_ENDPOINT } from "../../src/agent/protocol.ts";
import { geminiSessions } from "../../src/agent/engine/gemini.ts";
import { createHandler } from "../handler.ts";
import type { StartSession } from "../../src/agent/engine/model.ts";
import { admit, type UsageLimits } from "../usageLimit.ts";
import { fakeGemini } from "./fakeGemini.ts";
import { memoryStore } from "./memoryStore.ts";

/** "npm run dev:asistan": anahtar istemez, ağa çıkmaz */
export const fakeModel = (): StartSession =>
  geminiSessions({ apiKey: "sahte", fetch: fakeGemini({ latencyMs: 500 }) });

/**
 * Netlify Function'ın yerel karşılığı: aynı handler ve aynı sınırlar, sayaç
 * bellekte. Yalnız geliştirme sunucusunda çalışır, build'e girmez.
 */
export const localAgent = (
  startSession: StartSession,
  limits: UsageLimits,
): Plugin => {
  const store = memoryStore();
  const handle = createHandler({
    startSession,
    admit: (ip) => admit(store, ip, limits),
  });

  const respond = async (req: IncomingMessage, res: ServerResponse) => {
    const headers = new Headers({ "content-type": "application/json" });
    if (req.headers.origin) headers.set("origin", req.headers.origin);
    const response = await handle(
      new Request(`http://${req.headers.host}${AGENT_ENDPOINT}`, {
        method: "POST",
        headers,
        body: await text(req),
      }),
      "127.0.0.1",
    );
    res.statusCode = response.status;
    res.setHeader("content-type", "application/json");
    res.end(await response.text());
  };

  const attach = ({ middlewares }: { middlewares: Connect.Server }) => {
    middlewares.use(AGENT_ENDPOINT, (req, res) => void respond(req, res));
  };

  return {
    name: "yerel-asistan",
    configureServer: attach,
    configurePreviewServer: attach,
  };
};
