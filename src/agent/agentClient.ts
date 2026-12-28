import {
  AGENT_ENDPOINT,
  failure,
  parseReply,
  type AgentReply,
  type AgentRequest,
} from "./protocol.ts";

// Sunucunun 12 saniyelik bütçesinden biraz uzun: önce onun cevabı gelsin
const TIMEOUT_MS = 15_000;

/** Hiç hata fırlatmaz; her aksaklık gösterilebilir bir koda dönüşür */
export const askAgent = async (
  request: AgentRequest,
  signal: AbortSignal,
): Promise<AgentReply> => {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  try {
    const response = await fetch(AGENT_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.any([signal, timeout]),
    });
    const body: unknown = await response.json().catch(() => null);
    // Netlify'ın kendi hız sınırı JSON gövdesi olmadan 429 döner
    if (response.status === 429 && body === null) return failure("rate_limited");
    return parseReply(body);
  } catch {
    return failure(timeout.aborted ? "timeout" : "failed");
  }
};
