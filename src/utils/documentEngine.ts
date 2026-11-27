import { jsPDF } from 'jspdf';
import mammoth from 'mammoth';
import { Document, Packer, Paragraph, TextRun } from 'docx';
import type { Orientation, PaperSize } from '../types/workspace';

export interface DocumentPageSetup {
  paperSize: PaperSize;
  customWidthMm: number;
  customHeightMm: number;
  orientation: Orientation;
  marginMm: number;
  fontSizePt: number;
}

export const PAPER_MM: Record<Exclude<PaperSize, 'Custom'>, [number, number]> = {
  A4: [210, 297],
  A3: [297, 420],
  Letter: [215.9, 279.4],
  Legal: [215.9, 355.6],
};

export function resolvePaperDimensionsMm(setup: DocumentPageSetup): [number, number] {
  const base =
    setup.paperSize === 'Custom'
      ? [Math.max(50, setup.customWidthMm), Math.max(50, setup.customHeightMm)]
      : PAPER_MM[setup.paperSize];
  return setup.orientation === 'landscape' ? [base[1], base[0]] : [base[0], base[1]];
}

export async function parseDocxToHtmlAndText(
  arrayBuffer: ArrayBuffer
): Promise<{ html: string; text: string; warnings: string[] }> {
  const [htmlRes, rawRes] = await Promise.all([
    mammoth.convertToHtml({ arrayBuffer }),
    mammoth.extractRawText({ arrayBuffer }),
  ]);
  const warnings = htmlRes.messages.map((m) => m.message);
  return {
    html: htmlRes.value,
    text: rawRes.value,
    warnings,
  };
}

export function stripHtmlToParagraphs(html: string): string[] {
  const normalized = html
    .replace(/<\/(p|div|h1|h2|h3|h4|li|tr|br)\s*>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\r\n/g, '\n');
  return normalized.split('\n').map((line) => line.trimEnd());
}

export function generatePdfFromText(
  text: string,
  setup: DocumentPageSetup,
  title = 'Easy Enterprise Document'
): Uint8Array {
  const [wMm, hMm] = resolvePaperDimensionsMm(setup);
  const doc = new jsPDF({
    orientation: setup.orientation,
    unit: 'mm',
    format: [wMm, hMm],
  });
  doc.setProperties({ title, creator: 'Easy Enterprise Document Studio' });

  const margin = Math.max(5, Math.min(setup.marginMm, Math.min(wMm, hMm) / 3));
  const maxLineWidth = wMm - margin * 2;
  const lineHeightMm = setup.fontSizePt * 0.48;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(setup.fontSizePt);

  const paragraphs = text.split(/\r?\n/);
  let cursorY = margin + lineHeightMm;

  for (const para of paragraphs) {
    if (!para.trim()) {
      cursorY += lineHeightMm * 0.8;
      if (cursorY > hMm - margin) {
        doc.addPage([wMm, hMm], setup.orientation);
        cursorY = margin + lineHeightMm;
      }
      continue;
    }
    const wrapped = doc.splitTextToSize(para, maxLineWidth) as string[];
    for (const line of wrapped) {
      if (cursorY > hMm - margin) {
        doc.addPage([wMm, hMm], setup.orientation);
        cursorY = margin + lineHeightMm;
      }
      doc.text(line, margin, cursorY);
      cursorY += lineHeightMm;
    }
  }
  return new Uint8Array(doc.output('arraybuffer'));
}

export async function generateDocxFromPagesText(
  pagesText: string[],
  title = 'Converted Document'
): Promise<Blob> {
  const children: Paragraph[] = [
    new Paragraph({
      children: [
        new TextRun({
          text: title,
          bold: true,
          size: 32,
        }),
      ],
    }),
  ];

  pagesText.forEach((pageText, index) => {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `--- Page ${index + 1} ---`,
            bold: true,
            size: 20,
            color: '666666',
          }),
        ],
      })
    );
    const lines = pageText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length === 0) {
      children.push(new Paragraph({ children: [new TextRun({ text: '(No extractable text on this page)' })] }));
    } else {
      for (const line of lines) {
        children.push(new Paragraph({ children: [new TextRun({ text: line, size: 22 })] }));
      }
    }
  });

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });
  return Packer.toBlob(doc);
}
