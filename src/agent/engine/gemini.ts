import { isRecord } from "../tools.ts";
import {
  ModelRefusal,
  ModelUnavailable,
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
// Aynı büyüklükte çağrılar 1 sn de sürüyor 6 sn de: gecikme işten değil sıradan.
const BACKUP_AFTER_MS = 2_500;

interface GeminiOptions {
  apiKey: string;
  model?: string;
  fetch?: typeof fetch;
  backupAfterMs?: number;
}

// Google geçersiz anahtara 401 değil 400 dönüyor; ayıran şey gövdesi
const isKeyError = (status: number, body: string) =>
  status === 401 || status === 403 || /API[ _]key/i.test(body);

/**
 * İlk istek gecikirse ya da sunucu 5xx dönerse yanına bir ikincisini açar ve
 * önce biten kazanır. Gecikeni iptal edip baştan başlamak, bitmek üzere olan
 * bir cevabı çöpe atardı.
 */
const withBackup = async <T>(
  attempt: (signal: AbortSignal) => Promise<T>,
  signal: AbortSignal,
  backupAfterMs: number,
): Promise<T> => {
  const finished = new AbortController();
  const run = () => attempt(AbortSignal.any([signal, finished.signal]));
  let timer: ReturnType<typeof setTimeout> | undefined;

  const first = run();
  const slow = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, backupAfterMs);
  });
  const backup = Promise.race([first, slow])
    .catch((error: unknown) => {
      if (signal.aborted || error instanceof ModelRefusal) throw error;
    })
    .then((result) => result ?? run());

  try {
    return await Promise.any([first, backup]);
  } catch (error) {
    throw error instanceof AggregateError ? error.errors.at(-1) : error;
  } finally {
    clearTimeout(timer);
    finished.abort();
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
    backupAfterMs = BACKUP_AFTER_MS,
  }: GeminiOptions): StartSession =>
  ({
    system,
    message,
    tools,
    mustCallTool = false,
    maxOutputTokens = MAX_OUTPUT_TOKENS,
    backupAfterMs: sessionBackupMs = backupAfterMs,
  }) => {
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
            max_output_tokens: maxOutputTokens,
            ...(mustCallTool && { tool_choice: "any" }),
            thinking_level: "minimal",
          },
        }),
      });
      if (response.ok) return response.json();
      if (response.status >= 500) 
        throw new ModelUnavailable(`Gemini ${response.status}`);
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
        const body = await withBackup(request, signal, sessionBackupMs);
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
