import { answerRequest } from "./engine/answer.ts";
import { geminiSessions } from "./engine/gemini.ts";
import { ModelRefusal, ModelUnavailable } from "./engine/model.ts";
import {
  failure,
  type AgentReply,
  type AgentRequest,
  type OwnKeyFailureCode,
} from "./protocol.ts";

// Ziyaretçi kendi anahtarını girdiğinde agent döngüsü sunucuda değil burada,
// tarayıcıda çalışır ve doğrudan Google'a gider: anahtar bize hiç ulaşmaz.
// Yalnız bu seçenek açılınca inen ayrı bir parçadır.

const TIME_BUDGET_MS = 20_000;

interface OwnKeyOptions {
  apiKey: string;
  signal: AbortSignal;
  fetch?: typeof fetch;
}

export const askWithOwnKey = async (
  request: AgentRequest,
  { apiKey, signal, fetch }: OwnKeyOptions,
): Promise<AgentReply<OwnKeyFailureCode>> => {
  const timeout = AbortSignal.timeout(TIME_BUDGET_MS);
  try {
    return await answerRequest(
      request,
      geminiSessions({ apiKey, fetch }),
      AbortSignal.any([signal, timeout]),
    );
  } catch (error) {
    if (timeout.aborted) return failure("timeout");
    if (error instanceof ModelUnavailable) return failure("busy");
    if (error instanceof ModelRefusal && error.reason !== "bad_request")
      return failure(error.reason === "quota" ? "own_quota" : "bad_key");
    return failure("failed");
  }
};
