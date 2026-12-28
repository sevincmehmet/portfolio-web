import { isRecord } from "../src/agent/tools.ts";
import {
  ModelRefusal,
  type ModelTurn,
  type StartSession,
  type ToolCall,
  type ToolResult,
} from "./model.ts";

// Gemini Interactions API. Belge: https://aistudio.google.com/docs/function-calling
// SDK yerine düz fetch: tek uç nokta için bağımlılık ve soğuk başlatma maliyeti değmez.

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";
export const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const MAX_OUTPUT_TOKENS = 600;
// Çağrılar genelde 1-5 sn sürüyor ama arada biri takılıp kalıyor. Takılanı
// beklemek yerine bir kez yeniden denemek çoğu zaman daha çabuk biter.
const FIRST_TRY_MS = 6_000;

interface GeminiOptions {
  apiKey: string;
  model?: string;
  fetch?: typeof fetch;
  firstTryMs?: number;
}

// Google geçersiz anahtara 401 değil 400 dönüyor; ayıran şey gövdesi
const isKeyError = (status: number, body: string) =>
  status === 401 || status === 403 || /API[ _]key/i.test(body);

/** İstek takılırsa ya da sunucu 5xx dönerse bir kez daha dener */
const withRetry = async <T>(
  attempt: (signal: AbortSignal) => Promise<T>,
  signal: AbortSignal,
  firstTryMs: number,
): Promise<T> => {
  try {
    return await attempt(
      AbortSignal.any([signal, AbortSignal.timeout(firstTryMs)]),
    );
  } catch (error) {
    if (signal.aborted || error instanceof ModelRefusal) throw error;
    return attempt(signal);
  }
};

const textOf = (step: Record<string, unknown>): string =>
  (Array.isArray(step.content) ? step.content : [])
    .filter(isRecord)
    .map((part) =>
      part.type === "text" && typeof part.text === "string" ? part.text : "",
    )
    .join("");

const toTurn = (steps: Record<string, unknown>[]): ModelTurn => ({
  text: steps
    .filter((step) => step.type === "model_output")
    .map(textOf)
    .join("")
    .trim(),
  toolCalls: steps
    .filter((step) => step.type === "function_call")
    .map(
      (step): ToolCall => ({
        id: typeof step.id === "string" ? step.id : "",
        name: step.name,
        args: step.arguments,
      }),
    ),
});

const resultStep = ({ call, text }: ToolResult) => ({
  type: "function_result",
  call_id: call.id,
  name: call.name,
  result: [{ type: "text", text }],
});

export const geminiSessions =
  ({
    apiKey,
    model = DEFAULT_MODEL,
    fetch: send = fetch,
    firstTryMs = FIRST_TRY_MS,
  }: GeminiOptions): StartSession =>
  ({ system, message, tools }) => {
    // store: false iken geçmişi biz taşırız; modelin adımları imzalı
    // olduğundan olduğu gibi geri gönderilmek zorunda.
    const history: unknown[] = [{ type: "user_input", content: message }];

    const request = async (signal: AbortSignal): Promise<unknown> => {
      const response = await send(ENDPOINT, {
        method: "POST",
        signal,
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          model,
          // Varsayılan true: Google konuşmayı günlerce saklar
          store: false,
          system_instruction: system,
          input: history,
          tools: tools.map((tool) => ({ type: "function", ...tool })),
          generation_config: {
            max_output_tokens: MAX_OUTPUT_TOKENS,
            thinking_level: "minimal",
          },
        }),
      });
      if (response.ok) return response.json();
      if (response.status >= 500) throw new Error(`Gemini ${response.status}`);
      throw new ModelRefusal(
        response.status === 429
          ? "quota"
          : isKeyError(response.status, await response.text())
            ? "bad_key"
            : "bad_request",
      );
    };

    return {
      async next(results, signal) {
        history.push(...results.map(resultStep));
        const body = await withRetry(request, signal, firstTryMs);
        if (!isRecord(body) || !Array.isArray(body.steps))
          throw new Error("Gemini: beklenmeyen cevap biçimi");
        const steps = body.steps
          .filter(isRecord)
          .filter((step) => step.type !== "user_input");
        history.push(...steps);
        return toTurn(steps);
      },
    };
  };
