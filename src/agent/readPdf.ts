import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
// "worker&url": .js olarak çıkar; .mjs her sunucuda doğru türle gelmiyor
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.mjs?worker&url";
import { extractText, type PdfText } from "./pdfText.ts";

// Büyük kütüphane yalnız bu dosyada: ziyaretçi PDF seçince iner. Eski sürüm
// (legacy): LinkedIn ve Instagram'ın iç tarayıcıları güncel olmayabiliyor.
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export const readPdf = async (file: File): Promise<PdfText> =>
  extractText(new Uint8Array(await file.arrayBuffer()), pdfjs);
