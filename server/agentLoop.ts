import {
  MAX_ACTIONS,
  MAX_ANSWER_LENGTH,
  type AgentReply,
  type AgentRequest,
} from "../src/agent/protocol.ts";
import {
  movesVisitor,
  parseAction,
  toolDeclarations,
  type AgentAction,
} from "../src/agent/tools.ts";
import type { StartSession, ToolCall, ToolResult } from "./model.ts";
import { systemPrompt, visitorMessage } from "./prompt.ts";

/** Bir soruda en çok bu kadar model çağrısı yapılır */
export const MAX_STEPS = 4;
/** Tek turda işlenen araç çağrısı; fazlası okunmadan reddedilir */
const MAX_CALLS_PER_STEP = 4;

const FALLBACK_ANSWER = "Sayfada gösterdim; başka bir şey sorabilirsiniz.";

const review = (call: ToolCall, accepted: AgentAction[]): string => {
  const parsed = parseAction(call.name, call.args);
  if (!parsed.ok) return `Reddedildi: ${parsed.reason}`;
  const { action } = parsed;
  if (accepted.length >= MAX_ACTIONS) return "Reddedildi: eylem sınırı doldu.";
  if (accepted.some((other) => other.tool === action.tool))
    return "Reddedildi: bu araç bu cevapta zaten kullanıldı.";
  if (movesVisitor(action) && accepted.some(movesVisitor))
    return "Reddedildi: ziyaretçi bu cevapta zaten bir yere götürüldü.";
  accepted.push(action);
  return "Kabul edildi; cevabınla birlikte ziyaretçinin ekranında uygulanacak.";
};

// Model bazen kuralı unutup Markdown yazar; ekranda ham işaret kalmasın
const plain = (text: string) => {
  const clean = text.replace(/\*\*|__|`|^#+\s*/gm, "").trim();
  return clean.length > MAX_ANSWER_LENGTH
    ? `${clean.slice(0, MAX_ANSWER_LENGTH - 1).trimEnd()}…`
    : clean;
};

/**
 * Agent döngüsü: model araç ister, kod doğrular, sonucu modele döner; model
 * araç istemeyi bırakınca biter. Araçlar burada çalışmaz, yalnız onaylanır:
 * etkileri ziyaretçinin sayfasında olduğu için uygulayan taraf istemcidir.
 */
export const runAgent = async (
  request: AgentRequest,
  startSession: StartSession,
  signal: AbortSignal,
): Promise<AgentReply> => {
  const session = startSession({
    system: systemPrompt(),
    message: visitorMessage(request),
    tools: toolDeclarations(),
  });
  const accepted: AgentAction[] = [];
  let results: ToolResult[] = [];
  let answer = "";

  for (let step = 0; step < MAX_STEPS; step++) {
    const turn = await session.next(results, signal);
    if (turn.text) answer = turn.text;
    if (turn.toolCalls.length === 0) break;
    results = turn.toolCalls.map((call, index) => ({
      call,
      text:
        index < MAX_CALLS_PER_STEP
          ? review(call, accepted)
          : "Reddedildi: tek seferde çok fazla araç.",
    }));
  }

  answer = plain(answer);
  if (!answer && accepted.length === 0) throw new Error("Model cevap vermedi");
  return { ok: true, answer: answer || FALLBACK_ANSWER, actions: accepted };
};
