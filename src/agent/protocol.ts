import type { ViewMode } from "../context/viewContextBase.ts";
import { jobHeadline, parseJobReport, type JobReport } from "./jobReport.ts";
import { parseSources, type SourceId } from "./sources.ts";
import {
  isRecord,
  parseAction,
  projectSlugs,
  viewModes,
  type AgentAction,
} from "./tools.ts";

// Tarayıcı ile sunucu arasındaki sözleşme. İki yön de "unknown" gelir ve
// burada doğrulanır: ne ziyaretçinin isteğine ne ağdan gelen cevaba güvenilir.

export const AGENT_ENDPOINT = "/api/asistan";
export const MAX_QUESTION_LENGTH = 300;
/** Uzunca bir ilanın görev ve nitelikler kısmı rahat sığar */
export const MAX_JOB_LENGTH = 6_000;
export const MAX_ANSWER_LENGTH = 700;
export const MAX_HISTORY = 3;
export const MAX_ACTIONS = 3;

export interface Turn {
  question: string;
  answer: string;
}

export interface AgentRequest {
  question: string;
  history: Turn[];
  /** "Bu proje" gibi sorular için ziyaretçinin baktığı yer */
  view: ViewMode;
  openProject: string | null;
  /** Doluysa soru değil, bu ilanın sitedeki işlerle karşılaştırması istenir */
  jobPosting: string | null;
}

export const failureCodes = [
  "disabled",
  "quota",
  "busy",
  "rate_limited",
  "invalid",
  "timeout",
  "failed",
] as const;
export type FailureCode = (typeof failureCodes)[number];

/** Yalnız ziyaretçinin kendi anahtarıyla sorduğu yolda görülür */
export type OwnKeyFailureCode = FailureCode | "bad_key" | "own_quota";

export type AgentReply<Code = FailureCode> =
  | {
      ok: true;
      answer: string;
      actions: AgentAction[];
      /** Cevabın dayandığı yerler; hepsi sitede var olan kimlikler */
      sources: SourceId[];
      job?: JobReport;
    }
  | { ok: false; code: Code };

export const failure = <Code extends OwnKeyFailureCode>(
  code: Code,
): { ok: false; code: Code } => ({ ok: false, code });

const oneOfOrNull = <V extends string>(
  values: readonly V[],
  value: unknown,
): V | null => values.find((candidate) => candidate === value) ?? null;

const text = (value: unknown, max: number): string | null => {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= max ? trimmed : null;
};

const parseTurn = (value: unknown): Turn | null => {
  if (!isRecord(value)) return null;
  const question = text(value.question, MAX_QUESTION_LENGTH);
  const answer = text(value.answer, MAX_ANSWER_LENGTH);
  return question && answer ? { question, answer } : null;
};

export const parseRequest = (body: unknown): AgentRequest | null => {
  if (!isRecord(body)) return null;
  const question = text(body.question, MAX_QUESTION_LENGTH);
  const view = oneOfOrNull(viewModes, body.view);
  if (!question || !view) return null;
  // Sığmayan ilan sessizce kesilmez: eksik metinle verilen karar yanlış olur
  const jobPosting = text(body.jobPosting, MAX_JOB_LENGTH);
  if (body.jobPosting != null && !jobPosting) return null;
  const history = Array.isArray(body.history) ? body.history : [];
  return {
    question,
    view,
    history: history
      .slice(-MAX_HISTORY)
      .map(parseTurn)
      .filter((turn) => turn !== null),
    openProject: oneOfOrNull(projectSlugs, body.openProject),
    jobPosting,
  };
};

export const parseReply = (body: unknown): AgentReply => {
  if (!isRecord(body)) return failure("failed");
  if (body.ok !== true)
    return failure(oneOfOrNull(failureCodes, body.code) ?? "failed");
  if (body.job !== undefined) {
    const job = parseJobReport(body.job);
    return job
      ? { ok: true, answer: jobHeadline[job.fit], actions: [], sources: [], job }
      : failure("failed");
  }
  const answer = text(body.answer, MAX_ANSWER_LENGTH);
  if (!answer || !Array.isArray(body.actions)) return failure("failed");
  const actions = body.actions
    .slice(0, MAX_ACTIONS)
    .map((item) =>
      isRecord(item) ? parseAction(item.tool, item.args) : { ok: false as const },
    )
    .flatMap((parsed) => (parsed.ok ? [parsed.action] : []));
  return { ok: true, answer, actions, sources: parseSources(body.sources) };
};
