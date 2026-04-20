import type { ExtractionResult } from "./types";
import { cleanOcrText } from "./cleanText";

type ProgressCallback = (message: string) => void;

const MIN_TEXT_LENGTH = 20;
const DEFAULT_VISION_SCALE = 1.4;

async function loadPdfJs() {
  const pdfjsLib = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  return pdfjsLib;
}

/**
 * Probeert tekst rechtstreeks uit de PDF te halen (embedded text).
 * Werkt voor digitale/tekst-gebaseerde PDF's.
 */
async function extractEmbeddedText(
  file: File,
  onProgress?: ProgressCallback
): Promise<{ text: string; pageCount: number }> {
  const pdfjsLib = await loadPdfJs();
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

  const textParts: string[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    onProgress?.(`Pagina ${i} van ${pdf.numPages} lezen...`);
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();

    const pageText = textContent.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ");

    if (pageText.trim()) {
      textParts.push(pageText);
    }
  }

  return {
    text: textParts.join("\n\n"),
    pageCount: pdf.numPages,
  };
}

/**
 * Rendert PDF-pagina's naar canvas en voert OCR uit met Tesseract.js.
 * Fallback voor gescande PDF's zonder embedded tekst.
 */
async function extractViaOcr(
  file: File,
  onProgress?: ProgressCallback
): Promise<{ text: string; pageCount: number; confidence: number }> {
  const pdfjsLib = await loadPdfJs();
  const Tesseract = await import("tesseract.js");

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

  const textParts: string[] = [];
  let totalConfidence = 0;

  for (let i = 1; i <= pdf.numPages; i++) {
    onProgress?.(
      `Pagina ${i} van ${pdf.numPages} scannen (OCR)...`
    );

    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 2.0 });

    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;

    const context = canvas.getContext("2d")!;
    await page.render({ canvas, canvasContext: context, viewport }).promise;

    const imageDataUrl = canvas.toDataURL("image/png");

    const {
      data: { text, confidence },
    } = await Tesseract.recognize(imageDataUrl, "nld+eng");

    if (text.trim()) {
      textParts.push(text);
    }
    totalConfidence += confidence;

    canvas.remove();
  }

  return {
    text: textParts.join("\n\n"),
    pageCount: pdf.numPages,
    confidence: totalConfidence / pdf.numPages,
  };
}

/**
 * Rendert PDF-pagina's naar compacte afbeeldingen voor vision-modellen.
 * Deze output kan naar een server-route gestuurd worden voor AI parsing.
 */
export async function renderPdfPagesForVision(
  file: File,
  options?: {
    maxPages?: number;
    scale?: number;
    onProgress?: ProgressCallback;
  }
): Promise<string[]> {
  const pdfjsLib = await loadPdfJs();
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

  const maxPages = Math.max(1, options?.maxPages ?? 6);
  const scale = options?.scale ?? DEFAULT_VISION_SCALE;
  const pageLimit = Math.min(pdf.numPages, maxPages);

  const images: string[] = [];

  for (let i = 1; i <= pageLimit; i++) {
    options?.onProgress?.(`Pagina ${i} voorbereiden voor AI...`);

    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;

    const context = canvas.getContext("2d");
    if (!context) {
      canvas.remove();
      continue;
    }

    await page.render({ canvas, canvasContext: context, viewport }).promise;

    // JPEG + kwaliteit 0.78 houdt payload beheersbaar.
    const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
    images.push(dataUrl);
    canvas.remove();
  }

  return images;
}

/**
 * Hoofdfunctie: haalt tekst uit een PDF-bestand.
 *
 * Strategie:
 * 1. Probeer eerst embedded tekst te extraheren (snel)
 * 2. Als er te weinig tekst is, val terug op OCR (langzamer, voor scans)
 *
 * TODO: Voeg hier later een strategy-pattern toe zodat je kunt
 * schakelen tussen lokale extractie en een server-side AI vision API
 * (bijv. via een /api/extract route met GPT-4 Vision of Claude).
 */
export async function extractTextFromPdf(
  file: File,
  onProgress?: ProgressCallback
): Promise<ExtractionResult> {
  onProgress?.("PDF wordt geladen...");

  const embedded = await extractEmbeddedText(file, onProgress);

  if (embedded.text.trim().length >= MIN_TEXT_LENGTH) {
    const rawText = embedded.text;
    const cleanedText = cleanOcrText(rawText);

    console.log("--- PDF Resultaat (embedded text) ---");
    console.log(cleanedText);

    return {
      rawText,
      cleanedText,
      method: "pdf-text",
      pageCount: embedded.pageCount,
      confidence: null,
      timestamp: new Date(),
    };
  }

  onProgress?.("Geen embedded tekst gevonden. OCR wordt gestart...");

  const ocrResult = await extractViaOcr(file, onProgress);
  const rawText = ocrResult.text;
  const cleanedText = cleanOcrText(rawText);

  console.log("--- PDF Resultaat (OCR fallback) ---");
  console.log(cleanedText);

  return {
    rawText,
    cleanedText,
    method: "ocr",
    pageCount: ocrResult.pageCount,
    confidence: ocrResult.confidence,
    timestamp: new Date(),
  };
}
