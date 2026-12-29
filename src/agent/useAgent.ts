import { useCallback, useEffect, useReducer, useRef } from "react";
import { matchPath } from "react-router-dom";
import { useView } from "../context/useView.ts";
import { askAgent } from "./agentClient.ts";
import { agentReducer, initialState } from "./agentState.ts";
import { presetTyped, type Preset } from "./presets.ts";
import { failure, type AgentRequest } from "./protocol.ts";
import { useSiteActions } from "./useSiteActions.ts";

const openProject = () =>
  matchPath("/mas/proje/:slug", window.location.pathname)?.params.slug ?? null;

// İki yol birbirine düşmez: ziyaretçinin anahtarı varsa sitenin sunucusuna,
// yoksa Google'a hiç gidilmez.
const send = async (
  request: AgentRequest,
  ownKey: string | null,
  signal: AbortSignal,
) => {
  if (!ownKey) return askAgent(request, signal);
  const engine = await import("./askWithOwnKey.ts").catch(() => null);
  return engine
    ? engine.askWithOwnKey(request, { apiKey: ownKey, signal })
    : failure("failed");
};

interface OwnKey {
  value: string | null;
  /** Google anahtarı reddedince çağrılır */
  onRejected: () => void;
}

export const useAgent = (ownKey: OwnKey) => {
  const [state, dispatch] = useReducer(agentReducer, initialState);
  const { viewMode } = useView();
  const { perform, goBack, goToStop } = useSiteActions();
  const pending = useRef<AbortController | null>(null);

  // Panel kapanınca bekleyen cevap sayfayı oynatmasın
  useEffect(() => () => pending.current?.abort(), []);

  const { exchange, history } = state;

  const runPreset = ({ question, answer, actions, tour }: Preset) => {
    pending.current?.abort();
    const outcome = perform(actions, tour);
    dispatch({ type: "answered", question, answer, outcome });
  };

  const ask = async (question: string, key = ownKey.value) => {
    const preset = presetTyped(question);
    if (preset) return runPreset(preset);

    pending.current?.abort();
    const { signal } = (pending.current = new AbortController());
    dispatch({ type: "asked", question });

    const reply = await send(
      { question, history, view: viewMode, openProject: openProject() },
      key,
      signal,
    );
    if (signal.aborted) return;
    if (!reply.ok) {
      if (reply.code === "bad_key") ownKey.onRejected();
      dispatch({ type: "failed", question, code: reply.code });
      return;
    }
    const outcome = perform(reply.actions);
    dispatch({ type: "answered", question, answer: reply.answer, outcome });
  };

  const cancel = useCallback(() => {
    pending.current?.abort();
    dispatch({ type: "cancelled" });
  }, []);

  const undo = () => {
    if (exchange?.status !== "answered" || !exchange.outcome.cameFrom) return;
    goBack(exchange.outcome.cameFrom);
    dispatch({ type: "undone" });
  };

  const endTour = useCallback(() => dispatch({ type: "tour_ended" }), []);

  return { exchange, ask, runPreset, cancel, undo, endTour, goToStop };
};
