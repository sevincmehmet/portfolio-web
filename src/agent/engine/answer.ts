import type { AgentReply, AgentRequest } from "../protocol.ts";
import { runAgent } from "./agentLoop.ts";
import { runJobMatch } from "./jobMatch.ts";
import type { StartSession } from "./model.ts";

/** Sunucunun da kendi anahtarıyla soran tarayıcının da tek giriş noktası */
export const answerRequest = (
  request: AgentRequest,
  startSession: StartSession,
  signal: AbortSignal,
): Promise<AgentReply> =>
  request.jobPosting
    ? runJobMatch(request.jobPosting, startSession, signal)
    : runAgent(request, startSession, signal);
