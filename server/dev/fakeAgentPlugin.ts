import type { IncomingMessage, ServerResponse } from "node:http";
import { text } from "node:stream/consumers";
import type { Connect, Plugin } from "vite";
import { AGENT_ENDPOINT } from "../../src/agent/protocol.ts";
import { geminiSessions } from "../gemini.ts";
import { createHandler } from "../handler.ts";
import { admit } from "../usageLimit.ts";
import { fakeGemini } from "./fakeGemini.ts";
import { memoryStore } from "./memoryStore.ts";

/**
 * "npm run dev:asistan": Netlify Function'ın yerine aynı handler'ı sahte
 * modelle çalıştırır. Anahtar istemez, ağa çıkmaz; build'e girmez.
 */
export const fakeAgent = (): Plugin => {
  const store = memoryStore();
  const handle = createHandler({
    startSession: geminiSessions({
      apiKey: "sahte",
      fetch: fakeGemini({ latencyMs: 500 }),
    }),
    admit: (ip) => admit(store, ip, { perDay: 100, perVisitor: 50 }),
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
    name: "sahte-asistan",
    configureServer: attach,
    configurePreviewServer: attach,
  };
};
