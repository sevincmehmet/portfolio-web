import {
  MAX_HISTORY,
  type OwnKeyFailureCode,
  type Turn,
} from "./protocol.ts";
import type { Outcome } from "./useSiteActions.ts";

// Ekranda tek soru-cevap durur: burası bir sohbet kaydı değil, sayfanın yanında
// duran bir yardımcı. Önceki turlar yalnız modele bağlam olarak saklanır.

export type Exchange =
  | { status: "thinking"; question: string }
  | { status: "failed"; question: string; code: OwnKeyFailureCode }
  | {
      status: "answered";
      question: string;
      answer: string;
      outcome: Outcome;
      touring: boolean;
      undone: boolean;
    };

export interface AgentState {
  exchange: Exchange | null;
  history: Turn[];
}

export type AgentEvent =
  | { type: "asked"; question: string }
  | { type: "answered"; question: string; answer: string; outcome: Outcome }
  | { type: "failed"; question: string; code: OwnKeyFailureCode }
  | { type: "cancelled" }
  | { type: "tour_ended" }
  | { type: "undone" };

export const initialState: AgentState = { exchange: null, history: [] };

export const agentReducer = (
  state: AgentState,
  event: AgentEvent,
): AgentState => {
  const { exchange, history } = state;
  switch (event.type) {
    case "asked":
      return {
        history,
        exchange: { status: "thinking", question: event.question },
      };
    case "answered": {
      const { question, answer, outcome } = event;
      return {
        history: [...history, { question, answer }].slice(-MAX_HISTORY),
        exchange: {
          status: "answered",
          question,
          answer,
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
