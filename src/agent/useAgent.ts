import { useCallback, useEffect, useReducer, useRef } from "react";
import { matchPath } from "react-router-dom";
import { useView } from "../context/useView.ts";
import { askAgent } from "./agentClient.ts";
import { agentReducer, initialState } from "./agentState.ts";
import type { Preset } from "./presets.ts";
import { useSiteActions } from "./useSiteActions.ts";

const openProject = () =>
  matchPath("/mas/proje/:slug", window.location.pathname)?.params.slug ?? null;

export const useAgent = () => {
  const [state, dispatch] = useReducer(agentReducer, initialState);
  const { viewMode } = useView();
  const { perform, goBack, goToSection } = useSiteActions();
  const pending = useRef<AbortController | null>(null);

  // Panel kapanınca bekleyen cevap sayfayı oynatmasın
  useEffect(() => () => pending.current?.abort(), []);

  const { exchange, history } = state;

  const ask = async (question: string) => {
    pending.current?.abort();
    const request = new AbortController();
    pending.current = request;
    dispatch({ type: "asked", question });

    const reply = await askAgent(
      { question, history, view: viewMode, openProject: openProject() },
      request.signal,
    );
    if (request.signal.aborted) return;
    if (!reply.ok) {
      dispatch({ type: "failed", question, code: reply.code });
      return;
    }
    const outcome = perform(reply.actions);
    dispatch({ type: "answered", question, answer: reply.answer, outcome });
  };

  const runPreset = ({ question, answer, actions }: Preset) => {
    pending.current?.abort();
    const outcome = perform(actions);
    dispatch({ type: "answered", question, answer, outcome });
  };

  const cancel = () => {
    pending.current?.abort();
    dispatch({ type: "cancelled" });
  };

  const undo = () => {
    if (exchange?.status !== "answered" || !exchange.outcome.cameFrom) return;
    goBack(exchange.outcome.cameFrom);
    dispatch({ type: "undone" });
  };

  const endTour = useCallback(() => dispatch({ type: "tour_ended" }), []);

  return { exchange, ask, runPreset, cancel, undo, endTour, goToSection };
};
