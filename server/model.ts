import type { ToolDeclaration } from "../src/agent/tools.ts";

// Döngünün sağlayıcıdan beklediği en küçük arayüz. Başka bir modele geçmek,
// bunu uygulayan ikinci bir dosya yazmak demek; döngü değişmez.

export interface ToolCall {
  id: string;
  /** Model çıktısı: ad da argümanlar da doğrulanana kadar güvenilmez */
  name: unknown;
  args: unknown;
}

export interface ToolResult {
  call: ToolCall;
  text: string;
}

export interface ModelTurn {
  text: string;
  toolCalls: ToolCall[];
}

export interface ModelSession {
  /** İlk çağrıda boş liste, sonrakilerde bir önceki turun araç sonuçları */
  next(results: ToolResult[], signal: AbortSignal): Promise<ModelTurn>;
}

export interface SessionInput {
  system: string;
  message: string;
  tools: ToolDeclaration[];
}

export type StartSession = (input: SessionInput) => ModelSession;

/** Sağlayıcının kendi kotası dolduğunda; diğer hatalardan ayrı gösterilir */
export class ModelQuotaError extends Error {}
