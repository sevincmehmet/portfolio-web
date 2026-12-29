import type * as PdfJs from "pdfjs-dist/legacy/build/pdf.mjs";

// İlan PDF'inden metin. Dosya cihazdan çıkmaz: yalnız buradan dönen metin,
// ziyaretçi kutuda görüp gönderirse ilan yolundan geçer.

export const MAX_PDF_BYTES = 5 * 1024 * 1024;
export const MAX_PDF_PAGES = 10;
/** Bundan az harf çıkıyorsa sayfa büyük ihtimalle fotoğraf */
const MIN_TEXT_LENGTH = 60;

export type PdfProblem =
  | "not_pdf"
  | "too_big"
  | "too_many_pages"
  | "locked"
  | "scanned"
  | "broken";

export type PdfText =
  | { ok: true; text: string }
  | { ok: false; problem: PdfProblem };

const failed = (problem: PdfProblem): PdfText => ({ ok: false, problem });

/** Kütüphane inmeden önce elenebilenler */
export const checkFile = async (file: File): Promise<PdfProblem | null> => {
  if (file.size > MAX_PDF_BYTES) return "too_big";
  // Uzantıya ve tarayıcının söylediği türe değil dosyanın kendisine bakılır
  const head = await file.slice(0, 1024).text();
  return head.includes("%PDF-") ? null : "not_pdf";
};

const tidy = (text: string) =>
  text
    .normalize("NFC")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const errorName = (error: unknown) =>
  error instanceof Error ? error.name : "";

export const extractText = async (
  data: Uint8Array<ArrayBuffer>,
  pdfjs: Pick<typeof PdfJs, "getDocument">,
): Promise<PdfText> => {
  const task = pdfjs.getDocument({ data, verbosity: 0 });
  try {
    const document = await task.promise;
    if (document.numPages > MAX_PDF_PAGES) return failed("too_many_pages");
    const pages: string[] = [];
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number);
      const { items } = await page.getTextContent();
      pages.push(
        items
          .map((item) =>
            "str" in item ? item.str + (item.hasEOL ? "\n" : "") : "",
          )
          .join(""),
      );
    }
    const text = tidy(pages.join("\n\n"));
    return text.length < MIN_TEXT_LENGTH
      ? failed("scanned")
      : { ok: true, text };
  } catch (error) {
    return failed(
      errorName(error) === "PasswordException" ? "locked" : "broken",
    );
  } finally {
    void task.destroy();
  }
};
