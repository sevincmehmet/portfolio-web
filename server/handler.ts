import {
  failure,
  parseRequest,
  type AgentReply,
  type FailureCode,
} from "../src/agent/protocol.ts";
import { answerRequest } from "../src/agent/engine/answer.ts";
import {
  ModelRefusal,
  ModelUnavailable,
  type StartSession,
} from "../src/agent/engine/model.ts";
import type { Admission } from "./usageLimit.ts";

// En uzun ilan ve JSON'un ekledikleri (satır sonu, tırnak kaçışları)
const MAX_BODY_LENGTH = 9_000;
const TIME_BUDGET_MS = 20_000;

const statusOf: Record<FailureCode, number> = {
  invalid: 400,
  rate_limited: 429,
  quota: 429,
  busy: 503,
  disabled: 503,
  timeout: 504,
  failed: 502,
};

export interface HandlerDeps {
  /** Anahtar yoksa null: uç nokta "kapalı" der, site aynen çalışır */
  startSession: StartSession | null;
  admit: (ip: string) => Promise<Admission>;
  timeBudgetMs?: number;
}

const respond = (reply: AgentReply) =>
  Response.json(reply, {
    status: reply.ok ? 200 : statusOf[reply.code],
    headers: { "cache-control": "no-store" },
  });

// Başka bir sitenin bu uç noktayı kendi sayfasından kullanmasını keser.
// Tarayıcı dışı istemciyi durdurmaz; onun için sınırlar var.
const isForeign = (request: Request) => {
  const origin = request.headers.get("origin");
  return origin !== null && origin !== new URL(request.url).origin;
};

const readJson = async (request: Request): Promise<unknown> => {
  const body = await request.text();
  if (body.length > MAX_BODY_LENGTH) return null;
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
};

// JSON hataları gövdeden parça taşır; konuşma günlüğe sızmasın diye yalnız türü
const reasonOf = (error: unknown) => {
  if (error instanceof SyntaxError) return "bozuk JSON";
  return error instanceof Error ? error.message : "bilinmeyen hata";
};

export const createHandler =
  ({ startSession, admit, timeBudgetMs = TIME_BUDGET_MS }: HandlerDeps) =>
  async (request: Request, ip: string): Promise<Response> => {
    if (isForeign(request)) return respond(failure("invalid"));
    const agentRequest = parseRequest(await readJson(request));
    if (!agentRequest) return respond(failure("invalid"));
    if (!startSession) return respond(failure("disabled"));

    const signal = AbortSignal.timeout(timeBudgetMs);
    try {
      const admission = await admit(ip);
      if (admission !== "ok") return respond(failure("quota"));
      return respond(await answerRequest(agentRequest, startSession, signal));
    } catch (error) {
      if (signal.aborted) return respond(failure("timeout"));
      console.error("asistan:", reasonOf(error));
      // Google'ın dakikalık sınırı: birazdan geçer, "bugün bitti" demek yanlış olur
      const overloaded =
        error instanceof ModelUnavailable ||
        (error instanceof ModelRefusal && error.reason === "quota");
      if (overloaded) return respond(failure("busy"));
      return respond(failure("failed"));
    }
  };
