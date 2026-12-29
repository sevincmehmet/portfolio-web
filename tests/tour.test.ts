import assert from "node:assert/strict";
import { test } from "node:test";
import { halfMinuteIntro, twoMinuteIntro } from "../src/agent/intros.ts";
import { presets, presetTyped } from "../src/agent/presets.ts";
import { tourFromLink } from "../src/agent/tourLink.ts";
import { projectSlugs } from "../src/agent/tools.ts";
import { sectionTour, stopDuration, type TourStop } from "../src/agent/tour.ts";

const seconds = (stops: TourStop[]) =>
  stops.reduce((total, stop) => total + stopDuration(stop), 0) / 1000;

test("tanıtım turları söz verdiği sürede biter", () => {
  const short = seconds(halfMinuteIntro);
  const long = seconds(twoMinuteIntro);
  assert.ok(short >= 26 && short <= 33, `${short} sn`);
  assert.ok(long >= 108 && long <= 126, `${long} sn`);
});

test("tanıtım turları var olan projelere gider ve iletişimde biter", () => {
  for (const stops of [halfMinuteIntro, twoMinuteIntro]) {
    for (const { target } of stops)
      if (target.kind === "project") assert.ok(projectSlugs.includes(target.slug));
    assert.deepEqual(stops.at(-1)?.target, { kind: "section", id: "iletisim" });
  }
});

test("bir modda aynı yere düşen bölümde bir kez durulur", () => {
  assert.equal(sectionTour(["deneyim", "hakkinda"], "vizyon").length, 1);
  assert.equal(sectionTour(["deneyim", "hakkinda"], "bento").length, 2);
});

test("süresini yazan ziyaretçi aynı turu alır, asıl sorusu olan almaz", () => {
  for (const typed of [
    "30 saniyem var",
    "30 saniyem var, tanıt",
    "30 snm var tanıt hemen",
    "otuz saniyem var Mehmet Ali'yi anlat",
  ])
    assert.equal(presetTyped(typed)?.tour, halfMinuteIntro, typed);
  for (const typed of ["2 dakikam var", "2 dkm var tanıt", "İki dakikam var, gezdir :)"])
    assert.equal(presetTyped(typed)?.tour, twoMinuteIntro, typed);
  for (const typed of [
    "2 dakikam var, Jollin'de ne yaptı?",
    "30 saniyede ne anlatırsın",
    "12 dakikam var",
    "Jollin nedir?",
  ])
    assert.equal(presetTyped(typed), undefined, typed);
});

test("paylaşım linki yalnız bilinen süreyi açar ve her birinin turu var", () => {
  for (const seconds of ["30", "120"]) {
    const linked = tourFromLink(`?tanit=${seconds}&utm_source=linkedin`);
    assert.equal(linked, seconds);
    assert.ok(presets.find(({ link }) => link === linked)?.tour);
  }
  for (const search of ["", "?tanit=", "?tanit=60", "?tanit=030", "?tanit=<b>", "?TANIT=30"])
    assert.equal(tourFromLink(search), null, search);
});
