import { useCallback, useEffect, useReducer, useRef } from "react";
import { matchPath } from "react-router-dom";
import { useView } from "../context/useView.ts";
import { askAgent } from "./agentClient.ts";
import { agentReducer, initialState, type JobPosting } from "./agentState.ts";
import { JOB_QUESTION, presetTyped, type Preset } from "./presets.ts";
import { failure, type AgentRequest } from "./protocol.ts";
import { useSiteActions } from "./useSiteActions.ts";

const openProject = () =>
  matchPath("/mas/proje/:slug", window.location.pathname)?.params.slug ?? null;

// İki yol birbirine düşmez: ziyaretçinin anahtarı varsa sitenin sunucusuna,
// yoksa Google'a hiç gidilmez.
const deliver = async (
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
  const { perform, goBack, goTo } = useSiteActions();
  const pending = useRef<AbortController | null>(null);

  // Panel kapanınca bekleyen cevap sayfayı oynatmasın
  useEffect(() => () => pending.current?.abort(), []);

  const { exchange, history } = state;

  const runPreset = ({ question, answer, actions, tour }: Preset) => {
    pending.current?.abort();
    const outcome = perform(actions, tour);
    dispatch({ type: "answered", question, answer, sources: [], outcome });
  };

  const send = async (
    question: string,
    job: JobPosting | null,
    key = ownKey.value,
  ) => {
    pending.current?.abort();
    const { signal } = (pending.current = new AbortController());
    dispatch({ type: "asked", question, job });

    const reply = await deliver(
      {
        question,
        history: job ? [] : history,
        view: viewMode,
        openProject: openProject(),
        jobPosting: job?.text ?? null,
      },
      key,
      signal,
    );
    if (signal.aborted) return;
    if (!reply.ok) {
      if (reply.code === "bad_key") ownKey.onRejected();
      dispatch({ type: "failed", question, code: reply.code, job });
      return;
    }
    const outcome = perform(reply.actions);
    const { answer, sources, job: report } = reply;
    dispatch({ type: "answered", question, answer, sources, report, outcome });
  };

  const ask = (question: string) => {
    const preset = presetTyped(question);
    if (preset) runPreset(preset);
    else void send(question, null);
  };

  const compareJob = (job: JobPosting) => void send(JOB_QUESTION, job);

  const retryWithKey = (key: string) => {
    if (exchange?.status === "failed")
      void send(exchange.question, exchange.job, key);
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

  return {
    exchange,
    ask,
    compareJob,
    retryWithKey,
    runPreset,
    cancel,
    undo,
    endTour,
    goTo,
  };
};
