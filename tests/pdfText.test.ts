import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import {
  checkFile,
  extractText,
  MAX_PDF_BYTES,
  MAX_PDF_PAGES,
} from "../src/agent/pdfText.ts";

const posting = new Uint8Array(
  readFileSync(new URL("./fixtures/ilan.pdf", import.meta.url)),
);

/** Metinsiz sayfalardan oluşan en küçük PDF */
const blankPdf = (pages: number) => {
  const kids = Array.from({ length: pages }, (_, i) => `${i + 3} 0 R`);
  return new TextEncoder().encode(
    [
      "%PDF-1.4",
      "1 0 obj <</Type/Catalog/Pages 2 0 R>> endobj",
      `2 0 obj <</Type/Pages/Count ${pages}/Kids[${kids.join(" ")}]>> endobj`,
      ...kids.map(
        (_, i) =>
          `${i + 3} 0 obj <</Type/Page/Parent 2 0 R/MediaBox[0 0 99 99]>> endobj`,
      ),
      "trailer <</Root 1 0 R>>",
      "%%EOF",
    ].join("\n"),
  );
};

test("PDF: Türkçe karakterler ve satırlar korunur", async () => {
  const result = await extractText(posting.slice(), pdfjs);
  assert.ok(result.ok);
  assert.match(result.text, /^Kıdemli Önyüz Geliştirici/);
  assert.match(result.text, /\nYetkiye göre değişen yönetim paneli ve raporlama ekranları\n/);
});

test("PDF: metinsiz, uzun ve bozuk dosya ayrı söylenir", async () => {
  const problem = async (data: Uint8Array<ArrayBuffer>) => {
    const result = await extractText(data, pdfjs);
    return result.ok || result.problem;
  };
  assert.equal(await problem(blankPdf(1)), "scanned");
  assert.equal(await problem(blankPdf(MAX_PDF_PAGES + 1)), "too_many_pages");
  assert.equal(await problem(posting.slice(0, 900)), "broken");
});

test("PDF: dosya türü uzantıdan değil içeriğinden anlaşılır", async () => {
  assert.equal(await checkFile(new File([posting], "ilan.pdf")), null);
  assert.equal(
    await checkFile(new File(["merhaba"], "ilan.pdf", { type: "application/pdf" })),
    "not_pdf",
  );
  const big = new File([posting, new Uint8Array(MAX_PDF_BYTES)], "ilan.pdf");
  assert.equal(await checkFile(big), "too_big");
});
