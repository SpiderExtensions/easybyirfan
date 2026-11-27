import { useEffect, useRef, useState } from 'react';
import { Printer, Sparkles } from 'lucide-react';
import type { Orientation, PaperSize } from '../../types/workspace';
import { createSamplePdfBytes, renderPdfPageToCanvas, extractPdfTextByPage } from '../../utils/pdfEngine';
import { createSamplePortraitDataUrl } from '../../utils/imageEngine';
import { parsePageRanges, validateFileSelection } from '../../utils/formatters';
import { FileDropzone } from '../FileDropzone';

interface PrintCenterProps {
  defaultPaperSize: PaperSize;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
}

export function PrintCenter({ defaultPaperSize, onNotify }: PrintCenterProps) {
  const [sourceKind, setSourceKind] = useState<'pdf' | 'image' | 'document'>('document');
  const [paperSize, setPaperSize] = useState<PaperSize>(defaultPaperSize);
  const [customW, setCustomW] = useState(210);
  const [customH, setCustomH] = useState(297);
  const [orientation, setOrientation] = useState<Orientation>('portrait');
  const [copies, setCopies] = useState(1);
  const [pageRange, setPageRange] = useState('1');
  const [marginsMm, setMarginsMm] = useState(12);
  const [scaleMode, setScaleMode] = useState<'fit' | 'actual' | 'custom'>('fit');
  const [customScalePct, setCustomScalePct] = useState(100);

  const [docText, setDocText] = useState(
    'Easy Enterprise Print Preview\n\nAdjust paper size (A4, A3, Letter, Legal, Custom), orientation, margins, and scale on the right, then click Print via Browser Dialog.'
  );
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pdfPageCount, setPdfPageCount] = useState(1);
  const [previewPage, setPreviewPage] = useState(1);

  const pdfCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (sourceKind !== 'pdf' || !pdfBytes || !pdfCanvasRef.current) return;
    renderPdfPageToCanvas(pdfBytes, previewPage, 1.35, pdfCanvasRef.current).catch(() => {});
  }, [sourceKind, pdfBytes, previewPage]);

  const handlePrint = () => {
    if (sourceKind === 'pdf' && pdfBytes) {
      try {
        parsePageRanges(pageRange, pdfPageCount);
      } catch (err) {
        onNotify('error', 'Invalid page range', (err as Error).message);
        return;
      }
    }
    // Inject dynamic @page rule for paper size & orientation
    const styleId = 'ee-dynamic-print-page';
    let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    const sizeCss =
      paperSize === 'Custom' ? `${customW}mm ${customH}mm` : `${paperSize} ${orientation}`;
    styleEl.textContent = `@media print { @page { size: ${sizeCss}; margin: ${marginsMm}mm; } }`;
    window.print();
  };

  const handleUpload = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    const v = validateFileSelection(f, ['pdf', 'png', 'jpg', 'jpeg', 'webp', 'txt']);
    if (!v.valid) {
      onNotify('error', 'Unsupported print file', v.error);
      return;
    }
    const ext = f.name.split('.').pop()?.toLowerCase();
    if (ext === 'pdf') {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const info = await extractPdfTextByPage(bytes);
      setPdfBytes(bytes);
      setPdfPageCount(info.pageCount);
      setPageRange(`1-${info.pageCount}`);
      setPreviewPage(1);
      setSourceKind('pdf');
    } else if (ext === 'txt') {
      setDocText(await f.text());
      setSourceKind('document');
    } else {
      setImageUrl(URL.createObjectURL(f));
      setSourceKind('image');
    }
    onNotify('success', 'File ready for print preview', f.name);
  };

  const scaleFactor =
    scaleMode === 'actual' ? 1 : scaleMode === 'custom' ? customScalePct / 100 : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4 no-print">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-bold text-zinc-950 dark:text-white">
            Print Center
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Preview and configure paper size, orientation, margins, copies, and scaling before printing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={async () => {
              const sample = await createSamplePdfBytes();
              setPdfBytes(sample);
              setPdfPageCount(3);
              setPageRange('1-3');
              setPreviewPage(1);
              setSourceKind('pdf');
            }}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Sample PDF
          </button>
          <button
            type="button"
            onClick={() => {
              setImageUrl(createSamplePortraitDataUrl());
              setSourceKind('image');
            }}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700"
          >
            Sample Image
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            Print via Browser Dialog
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Live Print Sheet Preview */}
        <div className="lg:col-span-7 space-y-3">
          <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-950 flex flex-col items-center justify-center min-h-[480px] print-area">
            <div
              className="bg-white text-zinc-950 shadow-lg border border-zinc-300 overflow-hidden transition-all"
              style={{
                width: orientation === 'landscape' ? 'min(100%, 560px)' : 'min(100%, 400px)',
                aspectRatio: orientation === 'landscape' ? '297 / 210' : '210 / 297',
                padding: `${Math.min(48, marginsMm * 1.4)}px`,
              }}
            >
              <div
                className="w-full h-full overflow-hidden flex flex-col justify-start"
                style={{
                  transform: `scale(${scaleFactor})`,
                  transformOrigin: 'top left',
                }}
              >
                {sourceKind === 'pdf' && pdfBytes && (
                  <canvas ref={pdfCanvasRef} className="max-w-full max-h-full object-contain mx-auto" />
                )}
                {sourceKind === 'image' && imageUrl && (
                  <img
                    src={imageUrl}
                    alt="Print preview"
                    className={
                      scaleMode === 'fit' ? 'w-full h-full object-contain' : 'max-w-none'
                    }
                  />
                )}
                {sourceKind === 'document' && (
                  <div className="text-xs leading-relaxed whitespace-pre-wrap">{docText}</div>
                )}
              </div>
            </div>

            {sourceKind === 'pdf' && pdfBytes && (
              <div className="flex items-center gap-2 mt-3 no-print text-xs">
                <button
                  type="button"
                  disabled={previewPage <= 1}
                  onClick={() => setPreviewPage((p) => p - 1)}
                  className="px-2.5 py-1 rounded border border-zinc-300 dark:border-zinc-700 disabled:opacity-40"
                >
                  Prev Page
                </button>
                <span className="font-mono tabular-nums">
                  Page {previewPage} / {pdfPageCount}
                </span>
                <button
                  type="button"
                  disabled={previewPage >= pdfPageCount}
                  onClick={() => setPreviewPage((p) => p + 1)}
                  className="px-2.5 py-1 rounded border border-zinc-300 dark:border-zinc-700 disabled:opacity-40"
                >
                  Next Page
                </button>
              </div>
            )}
          </div>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 no-print">
            Note: Web browsers protect hardware privacy and do not verify physical printer connection or ink status before opening the system print dialog. Set your final printer and copy count ({copies}) in the browser print dialog if prompted.
          </p>
        </div>

        {/* Print Controls */}
        <div className="lg:col-span-5 space-y-4 no-print">
          <FileDropzone
            accept=".pdf,.png,.jpg,.jpeg,.webp,.txt"
            label="Load PDF, Image, or Text file to print"
            hint="Supports PDF, PNG, JPG, WEBP, and TXT"
            compact
            onFiles={handleUpload}
          />

          <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3 text-xs">
            <h2 className="text-sm font-display font-semibold">Paper & Layout Settings</h2>

            <div className="grid grid-cols-2 gap-2">
              <label>
                Paper Size
                <select
                  value={paperSize}
                  onChange={(e) => setPaperSize(e.target.value as PaperSize)}
                  className="w-full h-9 px-2.5 mt-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                >
                  <option value="A4">A4</option>
                  <option value="A3">A3</option>
                  <option value="Letter">Letter</option>
                  <option value="Legal">Legal</option>
                  <option value="Custom">Custom</option>
                </select>
              </label>

              <label>
                Orientation
                <select
                  value={orientation}
                  onChange={(e) => setOrientation(e.target.value as Orientation)}
                  className="w-full h-9 px-2.5 mt-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                >
                  <option value="portrait">Portrait</option>
                  <option value="landscape">Landscape</option>
                </select>
              </label>
            </div>

            {paperSize === 'Custom' && (
              <div className="grid grid-cols-2 gap-2">
                <label>
                  Width (mm)
                  <input
                    type="number"
                    value={customW}
                    onChange={(e) => setCustomW(Number(e.target.value))}
                    className="w-full h-9 px-2.5 mt-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  />
                </label>
                <label>
                  Height (mm)
                  <input
                    type="number"
                    value={customH}
                    onChange={(e) => setCustomH(Number(e.target.value))}
                    className="w-full h-9 px-2.5 mt-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  />
                </label>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <label>
                Copies
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={copies}
                  onChange={(e) => setCopies(Math.max(1, Number(e.target.value)))}
                  className="w-full h-9 px-2.5 mt-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono"
                />
              </label>
              <label>
                Margins ({marginsMm} mm)
                <input
                  type="range"
                  min={0}
                  max={35}
                  value={marginsMm}
                  onChange={(e) => setMarginsMm(Number(e.target.value))}
                  className="w-full mt-3 accent-zinc-900 dark:accent-white"
                />
              </label>
            </div>

            {sourceKind === 'pdf' && (
              <label className="block">
                Page Range
                <input
                  type="text"
                  value={pageRange}
                  onChange={(e) => setPageRange(e.target.value)}
                  className="w-full h-9 px-2.5 mt-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono"
                />
              </label>
            )}

            <div className="space-y-2">
              <span className="block font-medium">Scale Mode</span>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'fit', label: 'Fit to Page' },
                  { id: 'actual', label: 'Actual Size' },
                  { id: 'custom', label: 'Custom %' },
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setScaleMode(s.id as 'fit' | 'actual' | 'custom')}
                    className={`py-2 rounded-lg border text-[11px] font-medium ${
                      scaleMode === s.id
                        ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 border-transparent'
                        : 'border-zinc-200 dark:border-zinc-700'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              {scaleMode === 'custom' && (
                <input
                  type="range"
                  min={40}
                  max={150}
                  value={customScalePct}
                  onChange={(e) => setCustomScalePct(Number(e.target.value))}
                  className="w-full accent-zinc-900 dark:accent-white"
                />
              )}
            </div>

            {sourceKind === 'document' && (
              <label className="block">
                Quick Printable Text
                <textarea
                  rows={4}
                  value={docText}
                  onChange={(e) => setDocText(e.target.value)}
                  className="w-full p-2.5 mt-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                />
              </label>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
