import type { JobReport } from "./jobReport.ts";
import type { SourceId } from "./sources.ts";
import {
  MAX_ANSWER_LENGTH,
  MAX_HISTORY,
  type OwnKeyFailureCode,
  type Turn,
} from "./protocol.ts";
import type { Outcome } from "./useSiteActions.ts";

// Ekranda tek soru-cevap durur: burası bir sohbet kaydı değil, sayfanın yanında
// duran bir yardımcı. Önceki turlar yalnız modele bağlam olarak saklanır.

export type Exchange =
  | { status: "thinking"; question: string; jobPosting: string | null }
  | {
      status: "failed";
      question: string;
      code: OwnKeyFailureCode;
      /** Yeniden denerken ziyaretçi ilanı bir daha yapıştırmasın */
      jobPosting: string | null;
    }
  | {
      status: "answered";
      question: string;
      answer: string;
      sources: SourceId[];
      job?: JobReport;
      outcome: Outcome;
      touring: boolean;
      undone: boolean;
    };

export interface AgentState {
  exchange: Exchange | null;
  history: Turn[];
}

export type AgentEvent =
  | { type: "asked"; question: string; jobPosting: string | null }
  | {
      type: "answered";
      question: string;
      answer: string;
      sources: SourceId[];
      job?: JobReport;
      outcome: Outcome;
    }
  | {
      type: "failed";
      question: string;
      code: OwnKeyFailureCode;
      jobPosting: string | null;
    }
  | { type: "cancelled" }
  | { type: "tour_ended" }
  | { type: "undone" };

export const initialState: AgentState = { exchange: null, history: [] };

// Sonraki "peki neyi eksik?" sorusu için: karşılaştırmanın düz metin özeti
const historyText = (answer: string, job?: JobReport) =>
  job
    ? [
        answer,
        `Uyanlar: ${job.matches.map((match) => match.text).join(" ")}`,
        `Sitede olmayanlar: ${job.missing.join(", ")}`,
      ]
        .join("\n")
        .slice(0, MAX_ANSWER_LENGTH)
    : answer;

export const agentReducer = (
  state: AgentState,
  event: AgentEvent,
): AgentState => {
  const { exchange, history } = state;
  switch (event.type) {
    case "asked":
      return {
        history,
        exchange: {
          status: "thinking",
          question: event.question,
          jobPosting: event.jobPosting,
        },
      };
    case "answered": {
      const { question, answer, sources, job, outcome } = event;
      return {
        history: [
          ...history,
          { question, answer: historyText(answer, job) },
        ].slice(-MAX_HISTORY),
        exchange: {
          status: "answered",
          question,
          answer,
          sources,
          job,
          outcome,
          touring: outcome.tour.length > 0,
          undone: false,
        },
      };
    }
    case "failed":
      return {
        history,
        exchange: {
          status: "failed",
          question: event.question,
          code: event.code,
          jobPosting: event.jobPosting,
        },
      };
    case "cancelled":
      return { history, exchange: null };
    case "tour_ended":
      return exchange?.status === "answered" && exchange.touring
        ? { history, exchange: { ...exchange, touring: false } }
        : state;
    case "undone":
      return exchange?.status === "answered"
        ? { history, exchange: { ...exchange, touring: false, undone: true } }
        : state;
  }
};
