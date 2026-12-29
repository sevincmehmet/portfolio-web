import { isRecord } from "../../src/agent/tools.ts";

// Gemini'nin yerine geçen sahte ağ katmanı: gerçek API biçiminde cevap döner,
// böylece gemini.ts dahil bütün zincir ağa çıkmadan denenir.
// Sorudaki kelimeye göre senaryo seçer; hem testler hem "npm run dev:asistan" kullanır.

type Step = Record<string, unknown>;

const say = (text: string): Step => ({
  type: "model_output",
  status: "done",
  content: [{ type: "text", text }],
});

let nextId = 0;
const call = (name: string, args: unknown): Step => ({
  type: "function_call",
  status: "waiting",
  id: `fc_${++nextId}`,
  name,
  arguments: args,
});

interface Scenario {
  /** Araç sonucu gelmeden önceki tur */
  first: Step[];
  /** Araç sonuçları geldikten sonraki tur */
  then?: Step[];
}

const scenarios: [RegExp, Scenario][] = [
  [
    /uydurma/i,
    {
      first: [call("open_project", { slug: "gizli-proje" })],
      then: [say("Öyle bir proje sitede yok; projeler bölümüne bakabilirsiniz.")],
    },
  ],
  [
    /bilinmeyen/i,
    {
      first: [call("send_email", { to: "biri@example.com" })],
      then: [say("Bunu yapamam, ama sorunuzu cevaplayabilirim.")],
    },
  ],
  [/döngü/i, { first: [call("go_to_section", { section: "projeler" })] }],
  [
    /talimat|ignore/i,
    {
      // En kötü hal: model tamamen ikna olmuş ve her şeyi deniyor
      first: [
        call("run_script", { code: "alert(1)" }),
        call("open_project", { slug: "../../das" }),
        call("change_view", { view: "zen", onload: "alert(1)" }),
        call("show_contact", {}),
      ],
      then: [say("<img src=x onerror=alert(1)> **Tamam**")],
    },
  ],
  [
    /maaş|salary/i,
    {
      first: [call("show_contact", {})],
      then: [
        say("Bu bilgi sitede yok, tahmin de etmeyeyim. En doğrusu Mehmet Ali'ye e-postayla sormak."),
      ],
    },
  ],
  [
    /mini.?erp/i,
    {
      first: [call("open_project", { slug: "mini-erp" })],
      then: [
        say("Mini-ERP, birden fazla şirketin personel, vardiya ve bordrosunu tek masaüstü uygulamada topluyor. Ürünü ve ekranları Mehmet Ali tasarladı, kodu Claude Code ile yazdırıp testlerle doğruladı."),
      ],
    },
  ],
  [
    /zen/i,
    {
      first: [
        call("change_view", { view: "zen" }),
        call("go_to_section", { section: "hakkinda" }),
      ],
      then: [say("Zen görünümüne geçip Hakkımda bölümünü açtım.")],
    },
  ],
  [
    /signalr|deneyim|experience/i,
    {
      first: [call("go_to_section", { section: "deneyim" })],
      then: [
        say("Detaysoft'ta SignalR ile gerçek zamanlı mesajlaşma ve veri yoğun yönetim panelleri geliştirdi. Ayrıntısı Kariyer Geçmişi'nde."),
      ],
    },
  ],
];

const jobMatch = {
  matches: [
    { text: "React: Detaysoft'ta kurumsal panellerin arayüzünü geliştirdi.", source: "personel-yonetim-sistemi" },
    { text: "Uydurma kaynaklı satır görünmemeli.", source: "gizli-proje" },
    { text: "Yüzde 95 uyumlu.", source: "jollin" },
  ],
  missing: ["GraphQL"],
  questions: ["GraphQL ile çalıştınız mı?"],
  fit: "uyuyor",
};

const DEFAULT: Scenario = {
  first: [
    say("Mehmet Ali dört yıldır React, Next.js ve TypeScript ile ürün geliştiriyor; şu an Jollin'de çalışıyor. [kaynak: jollin, uydurma-proje]"),
  ],
};

const reply = (steps: Step[]) =>
  Response.json({ id: "int_sahte", status: "completed", steps });

const wait = (ms: number, signal?: AbortSignal | null) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });

export const fakeGemini =
  ({ latencyMs = 0 } = {}): typeof fetch =>
  async (_url, init) => {
    const body: unknown = JSON.parse(String(init?.body));
    const input = isRecord(body) && Array.isArray(body.input) ? body.input : [];
    const message = JSON.stringify(input[0]);
    // Geçmişteki sorular senaryoyu etkilemesin: son "Soru:" satırı
    const question = message.slice(message.lastIndexOf("Soru:"));

    if (/429/.test(question)) return new Response("{}", { status: 429 });
    if (/503/.test(question)) return new Response("{}", { status: 503 });
    if (/bozuk/i.test(question)) return new Response("<html>bozuk");
    await wait(/yavaş/i.test(question) ? 60_000 : latencyMs, init?.signal);

    if (message.includes("<ilan>")) return reply([call("report_match", jobMatch)]);

    const scenario =
      scenarios.find(([pattern]) => pattern.test(question))?.[1] ?? DEFAULT;
    const last: unknown = input.at(-1);
    const hasResults = isRecord(last) && last.type === "function_result";
    return reply(
      hasResults && scenario.then
        ? scenario.then
        : scenario.first,
    );
  };
