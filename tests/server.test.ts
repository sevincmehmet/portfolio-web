import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanApiKey } from "../src/agent/apiKey.ts";
import { askWithOwnKey } from "../src/agent/askWithOwnKey.ts";
import { fakeGemini } from "../server/dev/fakeGemini.ts";
import { memoryStore } from "../server/dev/memoryStore.ts";
import { geminiSessions } from "../src/agent/engine/gemini.ts";
import { createHandler, type HandlerDeps } from "../server/handler.ts";
import { admit, usageLimits } from "../server/usageLimit.ts";
import { findLeaks } from "../scripts/secretScan.ts";

const URL = "https://site.example/api/asistan";
const limits = { perDay: 5, perVisitor: 3 };

const post = async (
  question: string,
  deps: Partial<HandlerDeps> = {},
  headers: Record<string, string> = {},
) => {
  const handle = createHandler({
    startSession: geminiSessions({ apiKey: "sahte", fetch: fakeGemini() }),
    admit: async () => "ok",
    ...deps,
  });
  const response = await handle(
    new Request(URL, {
      method: "POST",
      headers,
      body: JSON.stringify({ question, view: "bento" }),
    }),
    "1.2.3.4",
  );
  const body: unknown = await response.json();
  return { status: response.status, body };
};

test("anahtar yoksa kapalı der, sayaca dokunmaz", async () => {
  const { status, body } = await post("merhaba", {
    startSession: null,
    admit: () => assert.fail("sayaç çağrılmamalı"),
  });
  assert.equal(status, 503);
  assert.deepEqual(body, { ok: false, code: "disabled" });
});

test("sağlayıcı 429/503, bozuk cevap ve yavaş cevap ayrı kodlara düşer", async () => {
  assert.deepEqual((await post("429")).body, { ok: false, code: "busy" });
  assert.deepEqual((await post("503")).body, { ok: false, code: "busy" });
  assert.deepEqual((await post("bozuk")).body, { ok: false, code: "failed" });
  assert.deepEqual((await post("yavaş", { timeBudgetMs: 30 })).body, {
    ok: false,
    code: "timeout",
  });
});

test("başka sitenin isteği ve büyük gövde modele gitmez", async () => {
  const startSession = () => assert.fail("model çağrılmamalı");
  const foreign = await post("x", { startSession }, { origin: "https://baska.example" });
  assert.equal(foreign.status, 400);
  assert.equal((await post("x".repeat(9000), { startSession })).status, 400);
});

test("sayaç çalışmıyorsa model çağrılmaz", async () => {
  const { body } = await post("merhaba", {
    startSession: () => assert.fail("model çağrılmamalı"),
    admit: () => Promise.reject(new Error("depo yok")),
  });
  assert.deepEqual(body, { ok: false, code: "failed" });
});

test("istek saklanmasın diye store: false gider", async () => {
  const bodies: string[] = [];
  const fake = fakeGemini();
  await post("Mini-ERP", {
    startSession: geminiSessions({
      apiKey: "sahte",
      fetch: (url, init) => {
        bodies.push(String(init?.body));
        return fake(url, init);
      },
    }),
  });
  assert.equal(bodies.length, 2);
  for (const body of bodies) assert.match(body, /"store":false/);
});

test("ziyaretçi ve gün sınırı", async () => {
  const store = memoryStore();
  const from = (ip: string) => admit(store, ip, limits);
  for (let i = 0; i < 3; i++) assert.equal(await from("1.1.1.1"), "ok");
  assert.equal(await from("1.1.1.1"), "visitor_full");
  assert.equal(await from("2.2.2.2"), "ok");
  assert.equal(await from("3.3.3.3"), "ok");
  assert.equal(await from("4.4.4.4"), "day_full");
});

test("aynı anda gelen istekler sınırı aşamaz", async () => {
  const store = memoryStore();
  const results = await Promise.allSettled(
    Array.from({ length: 20 }, (_, i) => admit(store, `10.0.0.${i}`, limits)),
  );
  const admitted = results.filter(
    (r) => r.status === "fulfilled" && r.value === "ok",
  );
  assert.ok(admitted.length <= limits.perDay);
});

test("yeni gün sayacı sıfırlar, eski kaydı siler; IP kayda yazılmaz", async () => {
  const store = memoryStore();
  await admit(store, "9.9.9.9", limits, new Date("2027-01-01T10:00:00Z"));
  const record = await store.read("2027-01-01");
  assert.doesNotMatch(JSON.stringify(record), /9\.9\.9\.9/);
  await admit(store, "9.9.9.9", limits, new Date("2027-01-02T10:00:00Z"));
  assert.deepEqual(store.keys(), ["2027-01-02"]);
});

test("kendi anahtarı: aynı döngü, hatalar anlaşılır kodlara düşer", async () => {
  const request = {
    question: "Mini-ERP nedir?",
    history: [],
    view: "bento" as const,
    openProject: null,
    jobPosting: null,
  };
  const ask = (fetch: typeof globalThis.fetch) =>
    askWithOwnKey(request, {
      apiKey: "ziyaretci-anahtari",
      signal: new AbortController().signal,
      fetch,
    });
  const refuse = (status: number, message: string) => async () =>
    Response.json({ error: { message } }, { status });

  const reply = await ask(fakeGemini());
  assert.ok(reply.ok);
  assert.equal(reply.actions[0].tool, "open_project");
  assert.deepEqual(await ask(refuse(400, "API key not valid.")), {
    ok: false,
    code: "bad_key",
  });
  assert.deepEqual(await ask(refuse(429, "")), { ok: false, code: "own_quota" });
  assert.deepEqual(await ask(refuse(400, "Unknown field")), {
    ok: false,
    code: "failed",
  });
});

test("sitenin anahtarı bozuksa ziyaretçiye anahtar hatası gösterilmez", async () => {
  const { body } = await post("merhaba", {
    startSession: geminiSessions({
      apiKey: "sahte",
      fetch: async () =>
        Response.json({ error: { message: "API key not valid" } }, { status: 400 }),
    }),
  });
  assert.deepEqual(body, { ok: false, code: "failed" });
});

test("anahtar biçimi: bariz yanlışlar elenir", () => {
  const key = "AbC-1_2.".repeat(5);
  assert.equal(cleanApiKey(`  ${key}\n`), key);
  for (const wrong of ["", "kisa", `${key} ${key}`, "https://aistudio.google.com/apikey"])
    assert.equal(cleanApiKey(wrong), null, wrong);
});

test("gizli bilgi taraması anahtarı ve sunucu izini yakalar", () => {
  assert.deepEqual(findLeaks("const a = 1", "cok-gizli"), []);
  assert.equal(findLeaks("x=cok-gizli", "cok-gizli").length, 1);
  assert.equal(findLeaks(`k="AIza${"a".repeat(35)}"`).length, 1);
  assert.equal(findLeaks("process.env.ASISTAN_GEMINI_KEY").length, 1);
});

test("tek ziyaretçi günlük hakkın onda birinden fazlasını kullanamaz", () => {
  assert.deepEqual(usageLimits(undefined), { perDay: 100, perVisitor: 10 });
  assert.deepEqual(usageLimits("1000"), { perDay: 1000, perVisitor: 20 });
  assert.equal(usageLimits("abc").perDay, 100);
});

test("kalabalık: yavaş depoda aynı anda 25 kişi sayılır, kimse düşmez", async () => {
  const store = memoryStore();
  const lag = () => new Promise((resolve) => setTimeout(resolve, 5 + Math.random() * 10));
  const slow: typeof store = {
    ...store,
    read: async (key) => (await lag(), store.read(key)),
    write: async (key, value, etag) => (await lag(), store.write(key, value, etag)),
  };
  const results = await Promise.allSettled(
    Array.from({ length: 25 }, (_, i) =>
      admit(slow, `10.0.1.${i}`, { perDay: 100, perVisitor: 10 }),
    ),
  );
  const admitted = results.filter((r) => r.status === "fulfilled").length;
  const today = await store.read(new Date().toISOString().slice(0, 10));
  assert.equal((today?.value as { total: number }).total, admitted);
  assert.equal(admitted, 25);
});
