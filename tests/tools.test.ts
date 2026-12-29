import assert from "node:assert/strict";
import { test } from "node:test";
import { presets } from "../src/agent/presets.ts";
import { parseReply, parseRequest } from "../src/agent/protocol.ts";
import {
  parseAction,
  projectSlugs,
  toolDeclarations,
  toolSpecs,
} from "../src/agent/tools.ts";
import { projectsData } from "../src/data/projectsData.ts";

test("geçerli çağrı temiz bir eyleme dönüşür, fazladan alan düşer", () => {
  assert.deepEqual(
    parseAction("open_project", { slug: "mini-erp", url: "https://kotu.example" }),
    { ok: true, action: { tool: "open_project", args: { slug: "mini-erp" } } },
  );
  assert.deepEqual(parseAction("show_contact", undefined), {
    ok: true,
    action: { tool: "show_contact", args: {} },
  });
});

test("liste dışı araç reddedilir", () => {
  for (const name of ["send_email", "toString", "__proto__", "", null, 7])
    assert.equal(parseAction(name, {}).ok, false, String(name));
});

test("uydurma slug ve diğer profilin slug'ı reddedilir", () => {
  const dasOnly = projectsData.das[0].slug;
  assert.ok(!projectSlugs.includes(dasOnly));
  for (const slug of ["gizli-proje", "../das", dasOnly, "", null, ["mini-erp"]])
    assert.equal(parseAction("open_project", { slug }).ok, false, String(slug));
});

test("tur 2-4 farklı ve bilinen duraktan oluşur", () => {
  const tour = (stops: unknown) => parseAction("start_tour", { stops }).ok;
  assert.equal(tour(["projeler", "iletisim"]), true);
  assert.equal(tour(["projeler"]), false);
  assert.equal(tour(["projeler", "projeler"]), false);
  assert.equal(tour(["projeler", "fiyatlar"]), false);
  assert.equal(
    tour(["projeler", "deneyim", "hakkinda", "iletisim", "projeler"]),
    false,
  );
  assert.equal(tour("projeler"), false);
});

test("modele giden şema doğrulamayla aynı listeyi taşır", () => {
  const declared = toolDeclarations();
  assert.deepEqual(
    declared.map((tool) => tool.name),
    Object.keys(toolSpecs),
  );
  const open = declared.find((tool) => tool.name === "open_project");
  const slug = open?.parameters.properties.slug;
  assert.ok(slug && "enum" in slug);
  assert.deepEqual(slug.enum, projectSlugs);
});

test("hazır sorular da aynı doğrulamadan geçer", () => {
  assert.equal(presets.length, 3);
  for (const { actions } of presets)
    for (const { tool, args } of actions)
      assert.equal(parseAction(tool, args).ok, true, tool);
});

test("istek: boş, uzun ve biçimsiz soru alınmaz", () => {
  const base = { view: "bento", history: [], openProject: null };
  assert.equal(parseRequest({ ...base, question: "  " }), null);
  assert.equal(parseRequest({ ...base, question: "a".repeat(301) }), null);
  assert.equal(parseRequest({ ...base, question: "x", view: "retro" }), null);
  assert.equal(parseRequest("x"), null);
});

test("istek: geçmiş kısaltılır, bilinmeyen proje düşer", () => {
  const turn = { question: "s", answer: "c" };
  const request = parseRequest({
    question: "bu ne?",
    view: "zen",
    history: [turn, turn, turn, turn, { question: "s" }],
    openProject: "gizli",
  });
  assert.equal(request?.history.length, 2);
  assert.equal(request?.openProject, null);
});

test("cevap: istemci sunucunun eylemlerini de yeniden doğrular", () => {
  const reply = parseReply({
    ok: true,
    answer: "Tamam",
    sources: ["jollin", "gizli", 7],
    actions: [
      { tool: "open_project", args: { slug: "yok" } },
      { tool: "change_view", args: { view: "zen" } },
      "bozuk",
    ],
  });
  assert.deepEqual(reply, {
    ok: true,
    answer: "Tamam",
    actions: [{ tool: "change_view", args: { view: "zen" } }],
    sources: ["jollin"],
  });
  assert.deepEqual(parseReply("<html>"), { ok: false, code: "failed" });
});
