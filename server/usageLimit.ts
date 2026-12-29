import { createHash, randomUUID } from "node:crypto";
import { isRecord } from "../src/agent/tools.ts";

// Serverless fonksiyonun belleği istekler arasında kaybolur ve aynı anda birden
// çok kopyası çalışır; bu yüzden sayaç bellekte değil kalıcı depoda tutulur.
// Günün bütün sayıları tek kayıtta: koşullu yazma ikisini birlikte korur.

export interface CounterStore {
  read(key: string): Promise<{ value: unknown; etag: string } | null>;
  /** Kayıt okunduğundan beri değiştiyse yazmaz, false döner */
  write(key: string, value: unknown, etag: string | null): Promise<boolean>;
  removeExcept(key: string): Promise<void>;
}

interface DayUsage {
  salt: string;
  total: number;
  visitors: Record<string, number>;
}

export interface UsageLimits {
  perDay: number;
  perVisitor: number;
}

const DEFAULT_DAILY_LIMIT = 100;
const VISITOR_DAILY_LIMIT = 20;

/** Canlıda da yerelde de aynı sınırlar; günlük toplam ortamdan değişebilir */
export const usageLimits = (dailyLimit: string | undefined): UsageLimits => {
  const perDay =
    Number(dailyLimit) > 0 ? Number(dailyLimit) : DEFAULT_DAILY_LIMIT;
  return {
    perDay,
    // Kimse günün onda birinden fazlasını tek başına tüketemez
    perVisitor: Math.min(VISITOR_DAILY_LIMIT, Math.ceil(perDay / 10)),
  };
};

export type Admission = "ok" | "day_full" | "visitor_full";

/** Paylaşım sonrası kalabalıkta aynı kayda yazanlar birbirini bekler */
const MAX_ATTEMPTS = 12;
const MAX_WAIT_MS = 400;

const parseUsage = (value: unknown): DayUsage => {
  if (
    !isRecord(value) ||
    typeof value.salt !== "string" ||
    typeof value.total !== "number" ||
    !isRecord(value.visitors)
  )
    throw new Error("Sayaç kaydı bozuk");
  const visitors = Object.entries(value.visitors).filter(
    (entry): entry is [string, number] => typeof entry[1] === "number",
  );
  return {
    salt: value.salt,
    total: value.total,
    visitors: Object.fromEntries(visitors),
  };
};

// IP yazılmaz; günlük tuzla özetlenir ve kayıt ertesi gün silinir
const visitorKey = (salt: string, ip: string) =>
  createHash("sha256").update(salt).update(ip).digest("base64url").slice(0, 16);

/**
 * Modele gitmeden önce bir hak ayırır. Sayaç okunamaz ya da yazılamazsa hata
 * fırlatır: ölçemediğimiz isteğe para harcamayız.
 */
export const admit = async (
  store: CounterStore,
  ip: string,
  limits: UsageLimits,
  now = new Date(),
): Promise<Admission> => {
  const day = now.toISOString().slice(0, 10);

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const record = await store.read(day);
    const usage: DayUsage = record
      ? parseUsage(record.value)
      : { salt: randomUUID(), total: 0, visitors: {} };
    const visitor = visitorKey(usage.salt, ip);
    const used = usage.visitors[visitor] ?? 0;

    if (usage.total >= limits.perDay) return "day_full";
    if (used >= limits.perVisitor) return "visitor_full";

    const saved = await store.write(
      day,
      {
        ...usage,
        total: usage.total + 1,
        visitors: { ...usage.visitors, [visitor]: used + 1 },
      },
      record?.etag ?? null,
    );
    if (saved) {
      if (!record) await store.removeExcept(day);
      return "ok";
    }
    // Aynı anda gelen istekler aynı ritimde yeniden çarpışmasın
    const ceiling = Math.min(MAX_WAIT_MS, 50 * 2 ** attempt);
    await new Promise((resolve) =>
      setTimeout(resolve, Math.random() * ceiling),
    );
  }
  throw new Error("Sayaç yazılamadı");
};
