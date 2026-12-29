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

/** Modele gösterilen araç; parametreler JSON Schema */
export interface ToolSchema {
  name: string;
  description: string;
  parameters: object;
}

export interface SessionInput {
  system: string;
  message: string;
  tools: ToolSchema[];
  /** Model düz metinle geçiştiremez, bir araç çağırmak zorunda */
  mustCallTool?: boolean;
  maxOutputTokens?: number;
  backupAfterMs?: number;
}

export type StartSession = (input: SessionInput) => ModelSession;

export type RefusalReason = "quota" | "bad_key" | "bad_request";

/** Sağlayıcı ayakta değil ya da aşırı yüklü (5xx) */
export class ModelUnavailable extends Error {}

/** Sağlayıcı isteği bilerek geri çevirdi; yeniden denemek bir şey değiştirmez */
export class ModelRefusal extends Error {
  readonly reason: RefusalReason;
  constructor(reason: RefusalReason) {
    super(`Model isteği reddetti: ${reason}`);
    this.reason = reason;
  }
}
