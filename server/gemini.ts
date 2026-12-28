import { isRecord } from "../src/agent/tools.ts";
import {
  ModelQuotaError,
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

interface GeminiOptions {
  apiKey: string;
  model?: string;
  fetch?: typeof fetch;
}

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
  }: GeminiOptions): StartSession =>
  ({ system, message, tools }) => {
    // store: false iken geçmişi biz taşırız; modelin adımları imzalı
    // olduğundan olduğu gibi geri gönderilmek zorunda.
    const history: unknown[] = [{ type: "user_input", content: message }];

    return {
      async next(results, signal) {
        history.push(...results.map(resultStep));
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

        if (response.status === 429) throw new ModelQuotaError();
        if (!response.ok) throw new Error(`Gemini ${response.status}`);

        const body: unknown = await response.json();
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
