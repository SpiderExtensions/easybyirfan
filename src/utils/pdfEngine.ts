import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import { jsPDF } from 'jspdf';
import type { PaperSize } from '../types/workspace';
import { parsePageRanges } from './formatters';

let pdfjsLoaded: Promise<typeof import('pdfjs-dist')> | null = null;

export async function getPdfJs() {
  if (!pdfjsLoaded) {
    pdfjsLoaded = import('pdfjs-dist').then((pdfjs) => {
      if (typeof window !== 'undefined' && pdfjs.GlobalWorkerOptions) {
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          'pdfjs-dist/build/pdf.worker.min.mjs',
          import.meta.url
        ).toString();
      }
      return pdfjs;
    });
  }
  return pdfjsLoaded;
}

export interface PdfMetadataInfo {
  title: string;
  author: string;
  subject: string;
  creator: string;
  pageCount: number;
}

export const PAPER_POINTS: Record<Exclude<PaperSize, 'Custom'>, [number, number]> = {
  A4: [595.28, 841.89],
  A3: [841.89, 1190.55],
  Letter: [612, 792],
  Legal: [612, 1008],
};

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [0.1, 0.1, 0.12];
  const r = Number.parseInt(clean.slice(0, 2), 16) / 255;
  const g = Number.parseInt(clean.slice(2, 4), 16) / 255;
  const b = Number.parseInt(clean.slice(4, 6), 16) / 255;
  return [r, g, b];
}

export async function createSamplePdfBytes(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('Easy Enterprise Sample Document');
  doc.setAuthor('Easy Enterprise');
  doc.setSubject('Workspace Verification Document');
  doc.setCreator('Easy Enterprise Studio');

  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await doc.embedFont(StandardFonts.Helvetica);

  const page1 = doc.addPage(PAPER_POINTS.A4);
  page1.drawText('EASY ENTERPRISE', {
    x: 56,
    y: 760,
    size: 24,
    font: fontBold,
    color: rgb(0.08, 0.08, 0.1),
  });
  page1.drawText('Sample Multi-Page PDF Workspace Document', {
    x: 56,
    y: 732,
    size: 13,
    font: fontRegular,
    color: rgb(0.35, 0.35, 0.4),
  });
  page1.drawLine({
    start: { x: 56, y: 716 },
    end: { x: 539, y: 716 },
    thickness: 1,
    color: rgb(0.82, 0.82, 0.85),
  });
  const lines1 = [
    'Welcome to the Easy Enterprise PDF Studio.',
    'You can view, zoom, search text, reorder, rotate, split, merge,',
    'watermark, sign, compress, or convert this document locally.',
    '',
    'Page 1 Summary:',
    '- Local browser-only processing protects document privacy.',
    '- No files leave your device during standard PDF edits.',
    '- Use Page 2 and Page 3 to test splitting, reordering, and OCR.',
  ];
  lines1.forEach((line, idx) => {
    page1.drawText(line, {
      x: 56,
      y: 675 - idx * 24,
      size: 12,
      font: fontRegular,
      color: rgb(0.15, 0.15, 0.18),
    });
  });

  const page2 = doc.addPage(PAPER_POINTS.A4);
  page2.drawText('Section 02 — Project Specifications', {
    x: 56,
    y: 760,
    size: 18,
    font: fontBold,
    color: rgb(0.08, 0.08, 0.1),
  });
  page2.drawText(
    'This second page is designed for testing page extraction, rotation, and search.',
    { x: 56, y: 724, size: 12, font: fontRegular, color: rgb(0.25, 0.25, 0.28) }
  );
  page2.drawRectangle({
    x: 56,
    y: 560,
    width: 483,
    height: 120,
    borderColor: rgb(0.75, 0.75, 0.8),
    borderWidth: 1,
  });
  page2.drawText('Signature & Approval Box (Test Add Signature / Add Text here)', {
    x: 72,
    y: 640,
    size: 11,
    font: fontRegular,
    color: rgb(0.45, 0.45, 0.5),
  });

  const page3 = doc.addPage(PAPER_POINTS.A4);
  page3.drawText('Section 03 — Print & Export Checklist', {
    x: 56,
    y: 760,
    size: 18,
    font: fontBold,
    color: rgb(0.08, 0.08, 0.1),
  });
  page3.drawText(
    'Keyword test: Easy Enterprise supports A4, A3, Letter, and Legal output.',
    { x: 56, y: 724, size: 12, font: fontRegular, color: rgb(0.25, 0.25, 0.28) }
  );

  return doc.save();
}

export async function renderPdfPageToCanvas(
  bytes: Uint8Array,
  pageNumber: number,
  scale: number,
  canvas: HTMLCanvasElement,
  password?: string
): Promise<{ width: number; height: number }> {
  const pdfjs = await getPdfJs();
  const loadingTask = pdfjs.getDocument({ data: bytes.slice(), password });
  const pdf = await loadingTask.promise;
  try {
    const safePage = Math.max(1, Math.min(pageNumber, pdf.numPages));
    const page = await pdf.getPage(safePage);
    const viewport = page.getViewport({ scale });
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    return { width: canvas.width, height: canvas.height };
  } finally {
    await pdf.cleanup();
  }
}

export async function extractPdfTextByPage(
  bytes: Uint8Array,
  password?: string
): Promise<{ pageCount: number; pagesText: string[] }> {
  const pdfjs = await getPdfJs();
  const loadingTask = pdfjs.getDocument({ data: bytes.slice(), password });
  const pdf = await loadingTask.promise;
  try {
    const pagesText: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const text = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      pagesText.push(text);
    }
    return { pageCount: pdf.numPages, pagesText };
  } finally {
    await pdf.cleanup();
  }
}

export async function readPdfMetadata(bytes: Uint8Array): Promise<PdfMetadataInfo> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return {
    title: doc.getTitle() ?? '',
    author: doc.getAuthor() ?? '',
    subject: doc.getSubject() ?? '',
    creator: doc.getCreator() ?? '',
    pageCount: doc.getPageCount(),
  };
}

export async function updatePdfMetadata(
  bytes: Uint8Array,
  meta: Omit<PdfMetadataInfo, 'pageCount'>
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  doc.setTitle(meta.title);
  doc.setAuthor(meta.author);
  doc.setSubject(meta.subject);
  doc.setCreator(meta.creator);
  return doc.save();
}

export async function mergePdfFiles(pdfs: Uint8Array[]): Promise<Uint8Array> {
  const merged = await PDFDocument.create();
  for (const bytes of pdfs) {
    const src = await PDFDocument.load(bytes);
    const copied = await merged.copyPages(src, src.getPageIndices());
    copied.forEach((p) => merged.addPage(p));
  }
  return merged.save();
}

export async function splitOrExtractPdf(bytes: Uint8Array, rangeInput: string): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes);
  const pages = parsePageRanges(rangeInput, src.getPageCount());
  if (pages.length === 0) throw new Error('Select at least one page to extract.');
  const out = await PDFDocument.create();
  const copied = await out.copyPages(
    src,
    pages.map((p) => p - 1)
  );
  copied.forEach((p) => out.addPage(p));
  return out.save();
}

export interface PagePlanItem {
  sourceIndex: number | 'blank';
  rotationDeg: number;
}

export async function rebuildPdfFromPlan(
  bytes: Uint8Array,
  plan: PagePlanItem[]
): Promise<Uint8Array> {
  if (plan.length === 0) throw new Error('A PDF must contain at least one page.');
  const src = await PDFDocument.load(bytes);
  const out = await PDFDocument.create();
  for (const item of plan) {
    if (item.sourceIndex === 'blank') {
      const page = out.addPage(PAPER_POINTS.A4);
      if (item.rotationDeg) page.setRotation(degrees(item.rotationDeg));
    } else {
      const [copied] = await out.copyPages(src, [item.sourceIndex]);
      if (item.rotationDeg) {
        const current = copied.getRotation().angle;
        copied.setRotation(degrees((current + item.rotationDeg) % 360));
      }
      out.addPage(copied);
    }
  }
  return out.save();
}

export async function compressPdfBytes(
  bytes: Uint8Array,
  level: 'standard' | 'strong'
): Promise<Uint8Array> {
  if (level === 'standard') {
    const doc = await PDFDocument.load(bytes);
    return doc.save({ useObjectStreams: true, addDefaultPage: false });
  }
  // Strong compression re-renders pages at compact JPEG quality inside jsPDF
  const pdfjs = await getPdfJs();
  const pdf = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  try {
    let outPdf: jsPDF | null = null;
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale: 1.25 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d')!;
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      const dataUrl = canvas.toDataURL('image/jpeg', 0.65);
      const orientation = viewport.width >= viewport.height ? 'landscape' : 'portrait';
      const wPt = (viewport.width / 1.25);
      const hPt = (viewport.height / 1.25);
      if (!outPdf) {
        outPdf = new jsPDF({ orientation, unit: 'pt', format: [wPt, hPt], compress: true });
      } else {
        outPdf.addPage([wPt, hPt], orientation);
      }
      outPdf.addImage(dataUrl, 'JPEG', 0, 0, wPt, hPt, undefined, 'FAST');
    }
    if (!outPdf) throw new Error('PDF contains no pages.');
    return new Uint8Array(outPdf.output('arraybuffer'));
  } finally {
    await pdf.cleanup();
  }
}

export async function addWatermarkToPdf(
  bytes: Uint8Array,
  text: string,
  opacity = 0.22,
  fontSize = 42
): Promise<Uint8Array> {
  if (!text.trim()) throw new Error('Enter watermark text first.');
  const doc = await PDFDocument.load(bytes);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    const textWidth = font.widthOfTextAtSize(text.trim(), fontSize);
    page.drawText(text.trim(), {
      x: Math.max(24, (width - textWidth * 0.7) / 2),
      y: height / 2,
      size: fontSize,
      font,
      color: rgb(0.4, 0.4, 0.45),
      opacity: Math.max(0.05, Math.min(0.9, opacity)),
      rotate: degrees(35),
    });
  }
  return doc.save();
}

export async function addPageNumbersToPdf(
  bytes: Uint8Array,
  position: 'bottom-center' | 'bottom-right'
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = doc.getPages();
  pages.forEach((page, index) => {
    const { width } = page.getSize();
    const label = `Page ${index + 1} of ${pages.length}`;
    const labelWidth = font.widthOfTextAtSize(label, 10);
    const x = position === 'bottom-center' ? (width - labelWidth) / 2 : width - labelWidth - 36;
    page.drawText(label, {
      x,
      y: 22,
      size: 10,
      font,
      color: rgb(0.35, 0.35, 0.4),
    });
  });
  return doc.save();
}

export async function addTextToPdfPage(
  bytes: Uint8Array,
  pageNumber: number,
  text: string,
  xPercent: number,
  yPercent: number,
  fontSize: number,
  colorHex: string
): Promise<Uint8Array> {
  if (!text.trim()) throw new Error('Enter text to add.');
  const doc = await PDFDocument.load(bytes);
  const pages = doc.getPages();
  const page = pages[Math.max(0, Math.min(pageNumber - 1, pages.length - 1))];
  const { width, height } = page.getSize();
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const [r, g, b] = hexToRgbTuple(colorHex);
  page.drawText(text, {
    x: (xPercent / 100) * width,
    y: height - (yPercent / 100) * height,
    size: fontSize,
    font,
    color: rgb(r, g, b),
  });
  return doc.save();
}

export async function addPngOverlayToPdfPage(
  bytes: Uint8Array,
  pageNumber: number,
  imageBytes: Uint8Array,
  mimeType: 'image/png' | 'image/jpeg',
  xPercent: number,
  yPercent: number,
  widthPercent: number
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  const pages = doc.getPages();
  const page = pages[Math.max(0, Math.min(pageNumber - 1, pages.length - 1))];
  const { width, height } = page.getSize();
  const embedded =
    mimeType === 'image/jpeg' ? await doc.embedJpg(imageBytes) : await doc.embedPng(imageBytes);
  const targetW = Math.max(30, (widthPercent / 100) * width);
  const targetH = targetW * (embedded.height / embedded.width);
  page.drawImage(embedded, {
    x: (xPercent / 100) * width,
    y: Math.max(12, height - (yPercent / 100) * height - targetH),
    width: targetW,
    height: targetH,
  });
  return doc.save();
}

export async function resizePdfPages(
  bytes: Uint8Array,
  target: Exclude<PaperSize, 'Custom'>
): Promise<Uint8Array> {
  const [targetW, targetH] = PAPER_POINTS[target];
  const src = await PDFDocument.load(bytes);
  const out = await PDFDocument.create();
  for (let i = 0; i < src.getPageCount(); i++) {
    const [embedded] = await out.embedPages([src.getPage(i)]);
    const scale = Math.min(targetW / embedded.width, targetH / embedded.height);
    const drawW = embedded.width * scale;
    const drawH = embedded.height * scale;
    const newPage = out.addPage([targetW, targetH]);
    newPage.drawPage(embedded, {
      x: (targetW - drawW) / 2,
      y: (targetH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }
  return out.save();
}

export async function cropPdfPages(bytes: Uint8Array, marginPt: number): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes);
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    const safeMargin = Math.max(0, Math.min(marginPt, Math.min(width, height) / 3));
    page.setCropBox(
      safeMargin,
      safeMargin,
      width - safeMargin * 2,
      height - safeMargin * 2
    );
  }
  return doc.save();
}

export async function imagesToPdfBytes(
  images: Array<{ bytes: Uint8Array; mime: 'image/png' | 'image/jpeg' }>,
  paperSize: Exclude<PaperSize, 'Custom'> = 'A4'
): Promise<Uint8Array> {
  if (images.length === 0) throw new Error('Add at least one image.');
  const doc = await PDFDocument.create();
  const [pageW, pageH] = PAPER_POINTS[paperSize];
  const margin = 24;
  for (const item of images) {
    const embedded =
      item.mime === 'image/jpeg' ? await doc.embedJpg(item.bytes) : await doc.embedPng(item.bytes);
    const page = doc.addPage([pageW, pageH]);
    const maxW = pageW - margin * 2;
    const maxH = pageH - margin * 2;
    const scale = Math.min(maxW / embedded.width, maxH / embedded.height);
    const drawW = embedded.width * scale;
    const drawH = embedded.height * scale;
    page.drawImage(embedded, {
      x: (pageW - drawW) / 2,
      y: (pageH - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }
  return doc.save();
}

export async function pdfPagesToImageBlobs(
  bytes: Uint8Array,
  format: 'png' | 'jpeg',
  scale = 2
): Promise<Array<{ page: number; blob: Blob }>> {
  const pdfjs = await getPdfJs();
  const pdf = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  try {
    const results: Array<{ page: number; blob: Blob }> = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d')!;
      if (format === 'jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Image encoding failed.'))),
          format === 'jpeg' ? 'image/jpeg' : 'image/png',
          0.92
        );
      });
      results.push({ page: i, blob });
    }
    return results;
  } finally {
    await pdf.cleanup();
  }
}

export async function protectPdfWithPassword(
  bytes: Uint8Array,
  userPassword: string,
  ownerPassword?: string
): Promise<Uint8Array> {
  if (!userPassword.trim()) throw new Error('Enter a password to protect this PDF.');
  const pdfjs = await getPdfJs();
  const pdf = await pdfjs.getDocument({ data: bytes.slice() }).promise;
  try {
    let outPdf: jsPDF | null = null;
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale: 1.75 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d')!;
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
      const wPt = viewport.width / 1.75;
      const hPt = viewport.height / 1.75;
      const orientation = wPt >= hPt ? 'landscape' : 'portrait';
      if (!outPdf) {
        outPdf = new jsPDF({
          orientation,
          unit: 'pt',
          format: [wPt, hPt],
          encryption: {
            userPassword: userPassword.trim(),
            ownerPassword: (ownerPassword || userPassword).trim(),
            userPermissions: ['print', 'copy'],
          },
        });
      } else {
        outPdf.addPage([wPt, hPt], orientation);
      }
      outPdf.addImage(dataUrl, 'JPEG', 0, 0, wPt, hPt);
    }
    if (!outPdf) throw new Error('PDF contains no pages.');
    return new Uint8Array(outPdf.output('arraybuffer'));
  } finally {
    await pdf.cleanup();
  }
}

export async function unlockPdfWithPassword(
  bytes: Uint8Array,
  password: string
): Promise<Uint8Array> {
  if (!password) throw new Error('Enter the authorized password to unlock this PDF.');
  const pdfjs = await getPdfJs();
  let pdf;
  try {
    pdf = await pdfjs.getDocument({ data: bytes.slice(), password }).promise;
  } catch {
    throw new Error('Incorrect password or unsupported encryption algorithm.');
  }
  try {
    let outPdf: jsPDF | null = null;
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale: 1.75 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(viewport.width));
      canvas.height = Math.max(1, Math.floor(viewport.height));
      const ctx = canvas.getContext('2d')!;
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
      const wPt = viewport.width / 1.75;
      const hPt = viewport.height / 1.75;
      const orientation = wPt >= hPt ? 'landscape' : 'portrait';
      if (!outPdf) {
        outPdf = new jsPDF({ orientation, unit: 'pt', format: [wPt, hPt] });
      } else {
        outPdf.addPage([wPt, hPt], orientation);
      }
      outPdf.addImage(dataUrl, 'JPEG', 0, 0, wPt, hPt);
    }
    if (!outPdf) throw new Error('PDF contains no pages.');
    return new Uint8Array(outPdf.output('arraybuffer'));
  } finally {
    await pdf.cleanup();
  }
}
