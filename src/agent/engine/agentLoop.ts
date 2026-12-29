import {
  MAX_ACTIONS,
  MAX_ANSWER_LENGTH,
  type AgentReply,
  type AgentRequest,
} from "../protocol.ts";
import {
  isRecord,
  movesVisitor,
  parseAction,
  REPLY_PARAM,
  toolDeclarations,
  type AgentAction,
} from "../tools.ts";
import { parseSources, type SourceId } from "../sources.ts";
import type { StartSession, ToolCall, ToolResult } from "./model.ts";
import { systemPrompt, visitorMessage } from "./prompt.ts";

/** Bir soruda en çok bu kadar model çağrısı yapılır */
export const MAX_STEPS = 4;
/** Tek turda işlenen araç çağrısı; fazlası okunmadan reddedilir */
const MAX_CALLS_PER_STEP = 4;

const looksEnglish = (question: string) =>
  !/[çğıöşü]/i.test(question) &&
  /\b(the|is|are|how|what|show|can|does|has|he|his|to|me)\b/i.test(question);

const shownText = (question: string) =>
  looksEnglish(question) ? "Here it is." : "Buyurun, sayfada gösterdim.";

const SOURCE_NOTE = /\s*[[(]?\b(?:kaynak|source)s?\s*:\s*([^\])\n]*)[\])]?\.?\s*$/i;

const splitSources = (reply: string) => {
  const note = SOURCE_NOTE.exec(reply);
  return note
    ? {
        text: reply.slice(0, note.index),
        sources: parseSources(note[1].split(/[\s,;]+/)),
      }
    : { text: reply, sources: [] };
};

/** Model kaynak yazmadıysa gösterdiği yer kaynaktır */
const shownSource = (actions: AgentAction[]): SourceId[] =>
  parseSources(
    actions.map((action) =>
      action.tool === "open_project"
        ? action.args.slug
        : action.tool === "go_to_section"
          ? action.args.section
          : null,
    ),
  );

// Model bazen "iletişim bilgileri burada" yazıp aracı çağırmayı unutur;
// ziyaretçi olmayan bir düğmeyi aramasın
const mentionsContact = (answer: string) =>
  /iletişim bilgi|e-posta|\bCV\b|contact (info|details)/i.test(answer);

interface Review {
  accepted: boolean;
  text: string;
}

const reject = (reason: string): Review => ({
  accepted: false,
  text: `Reddedildi: ${reason}`,
});

const review = (call: ToolCall, actions: AgentAction[]): Review => {
  const parsed = parseAction(call.name, call.args);
  if (!parsed.ok) return reject(parsed.reason);
  const { action } = parsed;
  if (actions.length >= MAX_ACTIONS) return reject("eylem sınırı doldu.");
  if (actions.some((other) => other.tool === action.tool))
    return reject("bu araç bu cevapta zaten kullanıldı.");
  if (movesVisitor(action) && actions.some(movesVisitor))
    return reject("ziyaretçi bu cevapta zaten bir yere götürüldü.");
  actions.push(action);
  return {
    accepted: true,
    text: "Kabul edildi; cevabınla birlikte ziyaretçinin ekranında uygulanacak.",
  };
};

const replyIn = ({ args }: ToolCall): string => {
  const reply = isRecord(args) ? args[REPLY_PARAM] : undefined;
  return typeof reply === "string" ? reply.trim() : "";
};

// Hız sözü kanıtsız bir garantidir; küçük model yasağa rağmen söylüyor.
// Yalnız hız kısmı düşer, cümle ayakta kalır.
const SPEED_CLAIMS: [RegExp, string][] = [
  [/\blearns(?: (?:very|really|pretty|quite))? (?:fast|quickly)\b/gi, "keeps learning"],
  [/\b(learn|adapts?|ships?|works?)(?: (?:very|really|pretty|quite))? (?:fast|quickly)\b/gi, "$1"],
  [/\b(picks? up(?: [\w-]+){0,4}?)(?: (?:very|really|pretty|quite))? (?:fast|quickly)\b/gi, "$1"],
  [/\ba (?:fast|quick) learner\b/gi, "a learner"],
  [/(?<!\p{L})(?:çabuk|hızlı|hızlıca|çabucak) (öğren|adapte ol|uyum sağla)/giu, "$1"],
];

// Model bazen kuralı unutup Markdown yazar; ekranda ham işaret kalmasın
const plain = (text: string) => {
  const clean = SPEED_CLAIMS.reduce(
    (result, [claim, rest]) => result.replace(claim, rest),
    text.replace(/\*\*|__|`|^#+\s*/gm, ""),
  ).trim();
  return clean.length > MAX_ANSWER_LENGTH
    ? `${clean.slice(0, MAX_ANSWER_LENGTH - 1).trimEnd()}…`
    : clean;
};

/**
 * Agent döngüsü: model araç ister, kod doğrular. Cevap çağrıyla birlikte
 * geldiyse ve hepsi kabul edildiyse iş biter; ret varsa ya da cevap yoksa sonuç
 * modele döner. Araçlar burada çalışmaz, yalnız onaylanır: etkileri
 * ziyaretçinin sayfasında olduğu için uygulayan taraf istemcidir.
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
  const actions: AgentAction[] = [];
  let results: ToolResult[] = [];
  let answer = "";

  for (let step = 0; step < MAX_STEPS; step++) {
    const turn = await session.next(results, signal);
    const reviews = turn.toolCalls.map((call, index) =>
      index < MAX_CALLS_PER_STEP
        ? review(call, actions)
        : reject("tek seferde çok fazla araç."),
    );
    // Reddedilen çağrının cevabı, olmamış bir işi olmuş gibi anlatır
    const replies = turn.toolCalls
      .filter((_, index) => reviews[index].accepted)
      .map(replyIn);
    answer = turn.text || replies.find(Boolean) || answer;

    const allAccepted = reviews.every((r) => r.accepted);
    const needsWords = !answer && (!actions.length || actions.some(movesVisitor));
    if (allAccepted && !needsWords) break;
    results = turn.toolCalls.map((call, index) => ({
      call,
      text: reviews[index].text,
    }));
    if (results.length === 0) break;
  }

  const { text, sources } = splitSources(answer);
  answer = plain(text);
  if (
    mentionsContact(answer) &&
    actions.length < MAX_ACTIONS &&
    !actions.some(({ tool }) => tool === "show_contact")
  )
    actions.push({ tool: "show_contact", args: {} });
  if (!answer && actions.length === 0) throw new Error("Model cevap vermedi");
  return {
    ok: true,
    answer: answer || shownText(request.question),
    actions,
    sources: sources.length > 0 ? sources : shownSource(actions),
  };
};
