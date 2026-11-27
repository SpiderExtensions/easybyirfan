import type { PdfMetadataInfo } from '../../utils/pdfEngine';
import { addPngOverlayToPdfPage } from '../../utils/pdfEngine';

export type { PagePlanItem } from '../../utils/pdfEngine';
export type { PdfMetadataInfo };

export async function addImageOrSignatureToPdf(
  pdfBytes: Uint8Array,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  xPercent: number,
  yPercent: number,
  widthPercent: number
): Promise<Uint8Array> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Failed to read signature canvas'))), 'image/png');
  });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return addPngOverlayToPdfPage(
    pdfBytes,
    pageNumber,
    bytes,
    'image/png',
    xPercent,
    yPercent,
    widthPercent
  );
}
