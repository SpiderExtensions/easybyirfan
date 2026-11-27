import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  FilePlus2,
  Fullscreen,
  Layers,
  Lock,
  Printer,
  RotateCw,
  Search,
  Sparkles,
  Trash2,
  Unlock,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { PaperSize, ProjectRecord } from '../../types/workspace';
import { formatBytes, triggerBlobDownload, validateFileSelection } from '../../utils/formatters';
import {
  addImageOrSignatureToPdf,
  type PagePlanItem,
  type PdfMetadataInfo,
} from './pdfHelpers';
import {
  addPageNumbersToPdf,
  addTextToPdfPage,
  addWatermarkToPdf,
  compressPdfBytes,
  createSamplePdfBytes,
  cropPdfPages,
  extractPdfTextByPage,
  imagesToPdfBytes,
  mergePdfFiles,
  pdfPagesToImageBlobs,
  protectPdfWithPassword,
  readPdfMetadata,
  rebuildPdfFromPlan,
  renderPdfPageToCanvas,
  resizePdfPages,
  splitOrExtractPdf,
  unlockPdfWithPassword,
  updatePdfMetadata,
} from '../../utils/pdfEngine';
import { FileDropzone } from '../FileDropzone';
import JSZip from 'jszip';

type PdfMode = 'viewer' | 'organize' | 'merge' | 'compress' | 'stamp' | 'security' | 'images';

interface PdfStudioProps {
  initialMode?: string;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
  onRecordProject: (project: Omit<ProjectRecord, 'id' | 'createdAt' | 'updatedAt'>) => void;
}

const MODE_TABS: Array<{ id: PdfMode; label: string }> = [
  { id: 'viewer', label: 'Viewer & Search' },
  { id: 'organize', label: 'Split & Organize' },
  { id: 'merge', label: 'Merge PDFs' },
  { id: 'compress', label: 'Compress' },
  { id: 'stamp', label: 'Text, Sign & Watermark' },
  { id: 'security', label: 'Protect, Unlock & Info' },
  { id: 'images', label: 'PDF ↔ Images' },
];

export function PdfStudio({ initialMode, onNotify, onRecordProject }: PdfStudioProps) {
  const [mode, setMode] = useState<PdfMode>(
    MODE_TABS.some((t) => t.id === initialMode) ? (initialMode as PdfMode) : 'viewer'
  );
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState('document.pdf');
  const [pageCount, setPageCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(1.15);
  const [fitMode, setFitMode] = useState<'custom' | 'width' | 'page'>('custom');
  const [busy, setBusy] = useState(false);

  // Viewer search & extracted text
  const [pagesText, setPagesText] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showTextPanel, setShowTextPanel] = useState(false);
  const [thumbnails, setThumbnails] = useState<string[]>([]);

  // Organize / Split
  const [splitRange, setSplitRange] = useState('1-2');
  const [pagePlan, setPagePlan] = useState<PagePlanItem[]>([]);
  const [resizeTarget, setResizeTarget] = useState<Exclude<PaperSize, 'Custom'>>('A4');
  const [cropMarginPt, setCropMarginPt] = useState(18);

  // Merge queue
  const [mergeList, setMergeList] = useState<Array<{ id: string; name: string; bytes: Uint8Array }>>([]);

  // Compress
  const [compressLevel, setCompressLevel] = useState<'standard' | 'strong'>('standard');

  // Stamp / Edit / Sign
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL');
  const [pageNumPos, setPageNumPos] = useState<'bottom-center' | 'bottom-right'>('bottom-center');
  const [addTextVal, setAddTextVal] = useState('Approved');
  const [addTextX, setAddTextX] = useState(15);
  const [addTextY, setAddTextY] = useState(18);
  const [addTextSize, setAddTextSize] = useState(18);
  const [addTextColor, setAddTextColor] = useState('#111827');
  const [sigX, setSigX] = useState(60);
  const [sigY, setSigY] = useState(75);
  const [sigWidthPct, setSigWidthPct] = useState(24);
  const [hasSignatureStroke, setHasSignatureStroke] = useState(false);

  // Security & Metadata
  const [protectPass, setProtectPass] = useState('');
  const [unlockPass, setUnlockPass] = useState('');
  const [metadata, setMetadata] = useState<PdfMetadataInfo>({
    title: '',
    author: '',
    subject: '',
    creator: '',
    pageCount: 0,
  });

  // Images ↔ PDF
  const [imageConvertFormat, setImageConvertFormat] = useState<'png' | 'jpeg'>('png');
  const [imagePaperSize, setImagePaperSize] = useState<Exclude<PaperSize, 'Custom'>>('A4');

  const mainCanvasRef = useRef<HTMLCanvasElement>(null);
  const viewerBoxRef = useRef<HTMLDivElement>(null);
  const sigCanvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingSigRef = useRef(false);

  useEffect(() => {
    if (initialMode && MODE_TABS.some((t) => t.id === initialMode)) {
      setMode(initialMode as PdfMode);
    }
  }, [initialMode]);

  const loadPdfData = useCallback(
    async (bytes: Uint8Array, name: string) => {
      setBusy(true);
      try {
        const [{ pageCount: count, pagesText: texts }, meta] = await Promise.all([
          extractPdfTextByPage(bytes),
          readPdfMetadata(bytes),
        ]);
        setPdfBytes(bytes);
        setFileName(name);
        setPageCount(count);
        setCurrentPage(1);
        setPagesText(texts);
        setMetadata(meta);
        setSplitRange(count >= 2 ? `1-${Math.min(2, count)}` : '1');
        setPagePlan(
          Array.from({ length: count }, (_, idx) => ({
            sourceIndex: idx,
            rotationDeg: 0,
          }))
        );

        // Render lightweight thumbnails (up to first 12 pages to stay fast)
        const thumbCount = Math.min(count, 12);
        const generatedThumbs: string[] = [];
        for (let p = 1; p <= thumbCount; p++) {
          const c = document.createElement('canvas');
          await renderPdfPageToCanvas(bytes, p, 0.25, c);
          generatedThumbs.push(c.toDataURL('image/jpeg', 0.75));
        }
        setThumbnails(generatedThumbs);
      } catch (err) {
        onNotify(
          'error',
          'Could not open PDF',
          err instanceof Error ? err.message : 'If this PDF is password protected, open Protect, Unlock & Info to unlock it first.'
        );
      } finally {
        setBusy(false);
      }
    },
    [onNotify]
  );

  // Render active page to canvas
  useEffect(() => {
    let cancelled = false;
    async function draw() {
      if (!pdfBytes || !mainCanvasRef.current) return;
      let effectiveScale = zoom;
      if (fitMode === 'width' && viewerBoxRef.current) {
        effectiveScale = Math.max(0.5, (viewerBoxRef.current.clientWidth - 48) / 595);
      } else if (fitMode === 'page') {
        effectiveScale = 1.0;
      }
      try {
        await renderPdfPageToCanvas(pdfBytes, currentPage, effectiveScale, mainCanvasRef.current);
      } catch {
        if (!cancelled) {
          // ignore transient render cancellations
        }
      }
    }
    draw();
    return () => {
      cancelled = true;
    };
  }, [pdfBytes, currentPage, zoom, fitMode, mode]);

  const handleUploadPdf = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const validation = validateFileSelection(file, ['pdf']);
    if (!validation.valid) {
      onNotify('error', 'Invalid PDF file', validation.error);
      return;
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (mode === 'security') {
      // Allow storing raw encrypted bytes even before unlocking
      setPdfBytes(bytes);
      setFileName(file.name);
      try {
        await loadPdfData(bytes, file.name);
      } catch {
        onNotify('info', 'Encrypted PDF loaded', 'Enter the password to unlock this PDF.');
      }
      return;
    }
    await loadPdfData(bytes, file.name);
    onNotify('success', 'PDF loaded', `${file.name} (${formatBytes(bytes.byteLength)})`);
  };

  const handleLoadSample = async () => {
    const sample = await createSamplePdfBytes();
    await loadPdfData(sample, 'easy-enterprise-sample.pdf');
    onNotify('success', 'Sample PDF ready', '3-page PDF created locally for testing.');
  };

  const applyAndCommit = async (
    nextBytes: Uint8Array,
    actionLabel: string,
    outputName?: string
  ) => {
    const finalName = outputName || fileName;
    await loadPdfData(nextBytes, finalName);
    onRecordProject({
      name: finalName,
      kind: 'pdf',
      action: actionLabel,
      inputFormat: 'PDF',
      outputFormat: 'PDF',
      sizeBytes: nextBytes.byteLength,
    });
    onNotify('success', `${actionLabel} complete`, `Updated ${finalName} (${formatBytes(nextBytes.byteLength)})`);
  };

  const handleDownloadCurrent = () => {
    if (!pdfBytes) return;
    triggerBlobDownload(new Blob([pdfBytes.slice()], { type: 'application/pdf' }), fileName);
    onRecordProject({
      name: fileName,
      kind: 'pdf',
      action: 'Export PDF',
      inputFormat: 'PDF',
      outputFormat: 'PDF',
      sizeBytes: pdfBytes.byteLength,
    });
  };

  const handlePrintCurrent = () => {
    if (!mainCanvasRef.current) return;
    window.print();
  };

  const handleFullscreen = () => {
    if (!viewerBoxRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      viewerBoxRef.current.requestFullscreen?.().catch(() => {});
    }
  };

  const searchMatches = searchTerm.trim()
    ? pagesText
        .map((text, idx) => ({
          page: idx + 1,
          count: text.toLowerCase().split(searchTerm.trim().toLowerCase()).length - 1,
        }))
        .filter((m) => m.count > 0)
    : [];

  // Signature drawing handlers
  const startSigDraw = (x: number, y: number) => {
    const ctx = sigCanvasRef.current?.getContext('2d');
    if (!ctx) return;
    isDrawingSigRef.current = true;
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
  };
  const moveSigDraw = (x: number, y: number) => {
    if (!isDrawingSigRef.current) return;
    const ctx = sigCanvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasSignatureStroke(true);
  };
  const endSigDraw = () => {
    isDrawingSigRef.current = false;
  };
  const clearSignature = () => {
    const c = sigCanvasRef.current;
    const ctx = c?.getContext('2d');
    if (c && ctx) {
      ctx.clearRect(0, 0, c.width, c.height);
      setHasSignatureStroke(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Studio Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4 no-print">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-bold text-zinc-950 dark:text-white">
            PDF Studio
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            View, edit, merge, split, compress, sign, watermark, protect, and convert PDFs locally.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleLoadSample}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Load Sample PDF
          </button>
          {pdfBytes && (
            <>
              <button
                type="button"
                onClick={handlePrintCurrent}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                Print
              </button>
              <button
                type="button"
                onClick={handleDownloadCurrent}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 hover:opacity-90"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Download PDF
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mode Tabs */}
      <div
        role="tablist"
        aria-label="PDF Studio tools"
        className="flex items-center gap-1.5 overflow-x-auto pb-1 no-print"
      >
        {MODE_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={mode === tab.id}
            onClick={() => setMode(tab.id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
              mode === tab.id
                ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                : 'border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* MERGE MODE */}
      {mode === 'merge' ? (
        <div className="space-y-4">
          <FileDropzone
            accept=".pdf,application/pdf"
            multiple
            label="Add multiple PDF files to merge"
            hint="Drag and drop two or more PDFs, reorder them below, then merge into one document"
            onFiles={async (files) => {
              const additions: Array<{ id: string; name: string; bytes: Uint8Array }> = [];
              for (const f of files) {
                const v = validateFileSelection(f, ['pdf']);
                if (!v.valid) {
                  onNotify('error', 'Skipped file', v.error);
                  continue;
                }
                additions.push({
                  id: `${f.name}-${Math.random().toString(36).slice(2)}`,
                  name: f.name,
                  bytes: new Uint8Array(await f.arrayBuffer()),
                });
              }
              setMergeList((prev) => [...prev, ...additions]);
            }}
          />

          {mergeList.length > 0 && (
            <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-display font-semibold">
                  Merge Queue ({mergeList.length} files)
                </h2>
                <button
                  type="button"
                  disabled={mergeList.length < 2 || busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const merged = await mergePdfFiles(mergeList.map((m) => m.bytes));
                      await applyAndCommit(merged, 'Merge PDFs', 'merged-document.pdf');
                      setMode('viewer');
                    } catch (err) {
                      onNotify('error', 'Merge failed', (err as Error).message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 disabled:opacity-40"
                >
                  Merge & Open Result
                </button>
              </div>
              <ul className="divide-y divide-zinc-200 dark:divide-zinc-800 text-xs">
                {mergeList.map((item, idx) => (
                  <li key={item.id} className="py-2.5 flex items-center justify-between gap-2">
                    <span className="font-medium truncate">
                      {idx + 1}. {item.name} ({formatBytes(item.bytes.byteLength)})
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => {
                          const copy = [...mergeList];
                          [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                          setMergeList(copy);
                        }}
                        aria-label={`Move ${item.name} up`}
                        className="p-1.5 rounded border border-zinc-200 dark:border-zinc-700 disabled:opacity-30"
                      >
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === mergeList.length - 1}
                        onClick={() => {
                          const copy = [...mergeList];
                          [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                          setMergeList(copy);
                        }}
                        aria-label={`Move ${item.name} down`}
                        className="p-1.5 rounded border border-zinc-200 dark:border-zinc-700 disabled:opacity-30"
                      >
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setMergeList((prev) => prev.filter((x) => x.id !== item.id))}
                        aria-label={`Remove ${item.name}`}
                        className="p-1.5 rounded text-red-600 dark:text-red-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : !pdfBytes && mode !== 'images' ? (
        <div className="space-y-4">
          <FileDropzone
            accept=".pdf,application/pdf"
            label="Upload a PDF document to begin"
            hint="Processed 100% locally in your browser — supports up to 100 MB PDFs"
            onFiles={handleUploadPdf}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left / Main Preview Pane */}
          <div className="xl:col-span-7 space-y-3">
            {pdfBytes && (
              <div
                ref={viewerBoxRef}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden"
              >
                {/* Viewer Toolbar */}
                <div className="px-3 py-2.5 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 no-print">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={currentPage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="px-2.5 py-1 text-xs rounded border border-zinc-200 dark:border-zinc-700 disabled:opacity-40"
                    >
                      Prev
                    </button>
                    <span className="text-xs font-mono tabular-nums px-1.5">
                      {currentPage} / {pageCount || 1}
                    </span>
                    <button
                      type="button"
                      disabled={currentPage >= pageCount}
                      onClick={() => setCurrentPage((p) => Math.min(pageCount, p + 1))}
                      className="px-2.5 py-1 text-xs rounded border border-zinc-200 dark:border-zinc-700 disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setFitMode('custom');
                        setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))));
                      }}
                      aria-label="Zoom out"
                      className="p-1.5 rounded border border-zinc-200 dark:border-zinc-700"
                    >
                      <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <span className="text-xs font-mono tabular-nums px-1.5">
                      {Math.round(zoom * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setFitMode('custom');
                        setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))));
                      }}
                      aria-label="Zoom in"
                      className="p-1.5 rounded border border-zinc-200 dark:border-zinc-700"
                    >
                      <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setFitMode('width')}
                      className={`px-2 py-1 text-[11px] rounded border ${
                        fitMode === 'width'
                          ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 border-transparent'
                          : 'border-zinc-200 dark:border-zinc-700'
                      }`}
                    >
                      Fit Width
                    </button>
                    <button
                      type="button"
                      onClick={() => setFitMode('page')}
                      className={`px-2 py-1 text-[11px] rounded border ${
                        fitMode === 'page'
                          ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 border-transparent'
                          : 'border-zinc-200 dark:border-zinc-700'
                      }`}
                    >
                      Fit Page
                    </button>
                    <button
                      type="button"
                      onClick={handleFullscreen}
                      aria-label="Toggle fullscreen viewer"
                      className="p-1.5 rounded border border-zinc-200 dark:border-zinc-700"
                    >
                      <Fullscreen className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {/* Canvas Area */}
                <div className="p-4 bg-zinc-100 dark:bg-zinc-950 overflow-auto max-h-[620px] flex justify-center print-area">
                  <canvas
                    ref={mainCanvasRef}
                    data-testid="pdf-preview-canvas"
                    className="shadow-md bg-white max-w-full h-auto"
                  />
                </div>

                {/* Thumbnails strip */}
                {thumbnails.length > 0 && (
                  <div className="p-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center gap-2 overflow-x-auto no-print">
                    {thumbnails.map((src, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setCurrentPage(i + 1)}
                        className={`shrink-0 rounded border p-0.5 transition-colors ${
                          currentPage === i + 1
                            ? 'border-zinc-950 dark:border-white'
                            : 'border-zinc-200 dark:border-zinc-800 opacity-70 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={src}
                          alt={`Page ${i + 1} thumbnail`}
                          className="w-12 h-16 object-cover rounded-xs"
                        />
                        <span className="block text-[10px] font-mono tabular-nums text-center mt-0.5">
                          {i + 1}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {!pdfBytes && mode === 'images' && (
              <div className="p-8 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-center text-xs text-zinc-500">
                Upload images on the right to assemble a new PDF, or load a PDF first to export pages as PNG/JPG.
              </div>
            )}
          </div>

          {/* Right Tool Control Column */}
          <div className="xl:col-span-5 space-y-4 no-print">
            {pdfBytes && (
              <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate text-zinc-950 dark:text-white">
                    {fileName}
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                    {pageCount} pages · {formatBytes(pdfBytes.byteLength)}
                  </p>
                </div>
                <FileDropzone
                  accept=".pdf,application/pdf"
                  label="Replace PDF"
                  hint="Click or drop"
                  onFiles={handleUploadPdf}
                  compact
                />
              </div>
            )}

            {/* VIEWER & SEARCH PANEL */}
            {mode === 'viewer' && pdfBytes && (
              <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-4">
                <h2 className="text-sm font-display font-semibold">Search & Text Selection</h2>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search text inside this PDF..."
                    aria-label="Search text inside PDF"
                    className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  />
                </div>
                {searchTerm.trim() && (
                  <div className="space-y-1.5 text-xs">
                    {searchMatches.length === 0 ? (
                      <p className="text-zinc-500">No matches found for "{searchTerm}".</p>
                    ) : (
                      searchMatches.map((m) => (
                        <button
                          key={m.page}
                          type="button"
                          onClick={() => setCurrentPage(m.page)}
                          className="w-full flex items-center justify-between px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                        >
                          <span>Page {m.page}</span>
                          <span className="font-mono tabular-nums text-zinc-500">
                            {m.count} match{m.count > 1 ? 'es' : ''}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}

                <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
                  <button
                    type="button"
                    onClick={() => setShowTextPanel((v) => !v)}
                    className="text-xs font-medium underline underline-offset-4"
                  >
                    {showTextPanel ? 'Hide Selectable Page Text' : 'Show Selectable Page Text'}
                  </button>
                  {showTextPanel && (
                    <textarea
                      readOnly
                      value={pagesText[currentPage - 1] || '(No selectable text layer on this page — use OCR Studio for scanned images.)'}
                      rows={6}
                      className="w-full p-2.5 text-xs font-mono rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950"
                    />
                  )}
                </div>
              </div>
            )}

            {/* SPLIT & ORGANIZE PANEL */}
            {mode === 'organize' && pdfBytes && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
                  <h2 className="text-sm font-display font-semibold">Split & Extract Page Range</h2>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={splitRange}
                      onChange={(e) => setSplitRange(e.target.value)}
                      placeholder="e.g. 1-2, 4"
                      aria-label="Page range to extract"
                      className="flex-1 h-9 px-3 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const extracted = await splitOrExtractPdf(pdfBytes, splitRange);
                          triggerBlobDownload(
                            new Blob([extracted.slice()], { type: 'application/pdf' }),
                            `extracted-${fileName}`
                          );
                          onRecordProject({
                            name: `extracted-${fileName}`,
                            kind: 'pdf',
                            action: `Extract pages (${splitRange})`,
                            inputFormat: 'PDF',
                            outputFormat: 'PDF',
                            sizeBytes: extracted.byteLength,
                          });
                          onNotify('success', 'Pages extracted', `Saved extracted-${fileName}`);
                        } catch (err) {
                          onNotify('error', 'Extract failed', (err as Error).message);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                    >
                      Extract & Download
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-display font-semibold">
                      Reorder, Rotate, Duplicate, Delete & Blank
                    </h2>
                    <button
                      type="button"
                      onClick={() =>
                        setPagePlan((prev) => [...prev, { sourceIndex: 'blank', rotationDeg: 0 }])
                      }
                      className="flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-zinc-200 dark:border-zinc-700"
                    >
                      <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Add Blank Page
                    </button>
                  </div>

                  <div className="max-h-64 overflow-y-auto divide-y divide-zinc-200 dark:divide-zinc-800 text-xs">
                    {pagePlan.map((item, idx) => (
                      <div key={idx} className="py-2 flex items-center justify-between gap-2">
                        <span className="font-mono tabular-nums">
                          #{idx + 1}{' '}
                          {item.sourceIndex === 'blank'
                            ? '(Blank A4)'
                            : `(Source p.${item.sourceIndex + 1})`}
                          {item.rotationDeg !== 0 ? ` · ${item.rotationDeg}°` : ''}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => {
                              const copy = [...pagePlan];
                              [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                              setPagePlan(copy);
                            }}
                            aria-label={`Move page ${idx + 1} up`}
                            className="p-1 rounded border border-zinc-200 dark:border-zinc-700 disabled:opacity-30"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === pagePlan.length - 1}
                            onClick={() => {
                              const copy = [...pagePlan];
                              [copy[idx + 1], copy[idx]] = [copy[idx], copy[idx + 1]];
                              setPagePlan(copy);
                            }}
                            aria-label={`Move page ${idx + 1} down`}
                            className="p-1 rounded border border-zinc-200 dark:border-zinc-700 disabled:opacity-30"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const copy = [...pagePlan];
                              copy[idx] = {
                                ...copy[idx],
                                rotationDeg: (copy[idx].rotationDeg + 90) % 360,
                              };
                              setPagePlan(copy);
                            }}
                            aria-label={`Rotate page ${idx + 1}`}
                            className="p-1 rounded border border-zinc-200 dark:border-zinc-700"
                          >
                            <RotateCw className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const copy = [...pagePlan];
                              copy.splice(idx + 1, 0, { ...item });
                              setPagePlan(copy);
                            }}
                            aria-label={`Duplicate page ${idx + 1}`}
                            className="p-1 rounded border border-zinc-200 dark:border-zinc-700"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={pagePlan.length <= 1}
                            onClick={() => setPagePlan((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label={`Delete page ${idx + 1}`}
                            className="p-1 rounded text-red-600 disabled:opacity-30"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const updated = await rebuildPdfFromPlan(pdfBytes, pagePlan);
                        await applyAndCommit(updated, 'Organize PDF Pages');
                      } catch (err) {
                        onNotify('error', 'Organize failed', (err as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="w-full py-2 text-xs font-medium rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                  >
                    Apply Page Organization
                  </button>
                </div>

                {/* Resize & Crop Pages */}
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <label className="block text-xs font-medium">Resize All Pages</label>
                    <select
                      value={resizeTarget}
                      onChange={(e) =>
                        setResizeTarget(e.target.value as Exclude<PaperSize, 'Custom'>)
                      }
                      className="w-full h-9 px-2.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    >
                      <option value="A4">A4</option>
                      <option value="A3">A3</option>
                      <option value="Letter">Letter</option>
                      <option value="Legal">Legal</option>
                    </select>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const resized = await resizePdfPages(pdfBytes, resizeTarget);
                          await applyAndCommit(resized, `Resize to ${resizeTarget}`);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="w-full py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      Resize Pages
                    </button>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-xs font-medium">
                      Crop Margins ({cropMarginPt} pt)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={72}
                      value={cropMarginPt}
                      onChange={(e) => setCropMarginPt(Number(e.target.value))}
                      className="w-full mt-2 accent-zinc-900 dark:accent-white"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const cropped = await cropPdfPages(pdfBytes, cropMarginPt);
                          await applyAndCommit(cropped, `Crop PDF (${cropMarginPt}pt)`);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="w-full py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      Crop Pages
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* COMPRESS PANEL */}
            {mode === 'compress' && pdfBytes && (
              <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-4">
                <h2 className="text-sm font-display font-semibold">Compress PDF</h2>
                <div className="space-y-2 text-xs">
                  <label className="flex items-start gap-2.5 p-3 rounded-lg border border-zinc-200 dark:border-zinc-700 cursor-pointer">
                    <input
                      type="radio"
                      name="compress-level"
                      checked={compressLevel === 'standard'}
                      onChange={() => setCompressLevel('standard')}
                      className="mt-0.5"
                    />
                    <span>
                      <strong className="block">Standard Object Stream Optimization</strong>
                      Preserves crisp vector text and selectable layers while removing redundant structures.
                    </span>
                  </label>
                  <label className="flex items-start gap-2.5 p-3 rounded-lg border border-zinc-200 dark:border-zinc-700 cursor-pointer">
                    <input
                      type="radio"
                      name="compress-level"
                      checked={compressLevel === 'strong'}
                      onChange={() => setCompressLevel('strong')}
                      className="mt-0.5"
                    />
                    <span>
                      <strong className="block">Strong Raster Compression</strong>
                      Re-encodes pages as compact JPEG streams for maximum size reduction on scanned PDFs.
                    </span>
                  </label>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const out = await compressPdfBytes(pdfBytes, compressLevel);
                      await applyAndCommit(out, `Compress PDF (${compressLevel})`);
                    } catch (err) {
                      onNotify('error', 'Compression failed', (err as Error).message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="w-full py-2.5 text-xs font-medium rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                >
                  {busy ? 'Compressing...' : 'Compress PDF Now'}
                </button>
              </div>
            )}

            {/* STAMP / TEXT / SIGN PANEL */}
            {mode === 'stamp' && pdfBytes && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
                  <h2 className="text-sm font-display font-semibold">Add Watermark & Page Numbers</h2>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={watermarkText}
                      onChange={(e) => setWatermarkText(e.target.value)}
                      placeholder="Watermark text"
                      aria-label="Watermark text"
                      className="flex-1 h-9 px-3 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const out = await addWatermarkToPdf(pdfBytes, watermarkText);
                          await applyAndCommit(out, 'Add Watermark');
                        } catch (err) {
                          onNotify('error', 'Watermark failed', (err as Error).message);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                    >
                      Stamp Watermark
                    </button>
                  </div>

                  <div className="flex gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                    <select
                      value={pageNumPos}
                      onChange={(e) =>
                        setPageNumPos(e.target.value as 'bottom-center' | 'bottom-right')
                      }
                      aria-label="Page number position"
                      className="flex-1 h-9 px-2.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    >
                      <option value="bottom-center">Bottom Center</option>
                      <option value="bottom-right">Bottom Right</option>
                    </select>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const out = await addPageNumbersToPdf(pdfBytes, pageNumPos);
                          await applyAndCommit(out, 'Add Page Numbers');
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                    >
                      Add Page Numbers
                    </button>
                  </div>
                </div>

                {/* Add Text to Current Page */}
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
                  <h2 className="text-sm font-display font-semibold">
                    Add Text to Page {currentPage}
                  </h2>
                  <input
                    type="text"
                    value={addTextVal}
                    onChange={(e) => setAddTextVal(e.target.value)}
                    aria-label="Text to add to PDF page"
                    className="w-full h-9 px-3 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  />
                  <div className="grid grid-cols-4 gap-2 text-[11px]">
                    <label>
                      X (%)
                      <input
                        type="number"
                        min={2}
                        max={90}
                        value={addTextX}
                        onChange={(e) => setAddTextX(Number(e.target.value))}
                        className="w-full h-8 px-2 mt-1 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </label>
                    <label>
                      Y (%)
                      <input
                        type="number"
                        min={2}
                        max={95}
                        value={addTextY}
                        onChange={(e) => setAddTextY(Number(e.target.value))}
                        className="w-full h-8 px-2 mt-1 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </label>
                    <label>
                      Size
                      <input
                        type="number"
                        min={8}
                        max={64}
                        value={addTextSize}
                        onChange={(e) => setAddTextSize(Number(e.target.value))}
                        className="w-full h-8 px-2 mt-1 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </label>
                    <label>
                      Color
                      <input
                        type="color"
                        value={addTextColor}
                        onChange={(e) => setAddTextColor(e.target.value)}
                        className="w-full h-8 mt-1 rounded border border-zinc-200 dark:border-zinc-700"
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const out = await addTextToPdfPage(
                          pdfBytes,
                          currentPage,
                          addTextVal,
                          addTextX,
                          addTextY,
                          addTextSize,
                          addTextColor
                        );
                        await applyAndCommit(out, 'Add Text to PDF');
                      } catch (err) {
                        onNotify('error', 'Add text failed', (err as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="w-full py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    Place Text on Page {currentPage}
                  </button>
                </div>

                {/* Sign PDF & Add Image */}
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-display font-semibold">
                      Sign PDF or Insert Image (Page {currentPage})
                    </h2>
                    <button
                      type="button"
                      onClick={clearSignature}
                      className="text-[11px] text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                    >
                      Clear Pad
                    </button>
                  </div>
                  <canvas
                    ref={sigCanvasRef}
                    width={360}
                    height={110}
                    onMouseDown={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      startSigDraw(
                        ((e.clientX - rect.left) / rect.width) * 360,
                        ((e.clientY - rect.top) / rect.height) * 110
                      );
                    }}
                    onMouseMove={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      moveSigDraw(
                        ((e.clientX - rect.left) / rect.width) * 360,
                        ((e.clientY - rect.top) / rect.height) * 110
                      );
                    }}
                    onMouseUp={endSigDraw}
                    onMouseLeave={endSigDraw}
                    className="w-full h-28 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white cursor-crosshair touch-none"
                  />
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <label>
                      X (%)
                      <input
                        type="number"
                        value={sigX}
                        onChange={(e) => setSigX(Number(e.target.value))}
                        className="w-full h-8 px-2 mt-1 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </label>
                    <label>
                      Y (%)
                      <input
                        type="number"
                        value={sigY}
                        onChange={(e) => setSigY(Number(e.target.value))}
                        className="w-full h-8 px-2 mt-1 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </label>
                    <label>
                      Width (%)
                      <input
                        type="number"
                        value={sigWidthPct}
                        onChange={(e) => setSigWidthPct(Number(e.target.value))}
                        className="w-full h-8 px-2 mt-1 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    disabled={busy || !hasSignatureStroke}
                    onClick={async () => {
                      if (!sigCanvasRef.current) return;
                      setBusy(true);
                      try {
                        const out = await addImageOrSignatureToPdf(
                          pdfBytes,
                          currentPage,
                          sigCanvasRef.current,
                          sigX,
                          sigY,
                          sigWidthPct
                        );
                        await applyAndCommit(out, 'Sign PDF');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="w-full py-2 text-xs font-medium rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 disabled:opacity-40"
                  >
                    Stamp Signature onto Page {currentPage}
                  </button>

                  <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800">
                    <FileDropzone
                      accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                      label="Or place a PNG/JPG image on this page"
                      hint="Stamps at the X/Y/Width coordinates above"
                      compact
                      onFiles={async (files) => {
                        const f = files[0];
                        if (!f) return;
                        const bytes = new Uint8Array(await f.arrayBuffer());
                        const mime = f.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
                        const { addPngOverlayToPdfPage } = await import('../../utils/pdfEngine');
                        const out = await addPngOverlayToPdfPage(
                          pdfBytes,
                          currentPage,
                          bytes,
                          mime,
                          sigX,
                          sigY,
                          sigWidthPct
                        );
                        await applyAndCommit(out, 'Add Image to PDF');
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* SECURITY & METADATA PANEL */}
            {mode === 'security' && pdfBytes && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4" aria-hidden="true" />
                    <h2 className="text-sm font-display font-semibold">Password Protect PDF</h2>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={protectPass}
                      onChange={(e) => setProtectPass(e.target.value)}
                      placeholder="Set open password"
                      aria-label="Password to protect PDF"
                      className="flex-1 h-9 px-3 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                    <button
                      type="button"
                      disabled={busy || !protectPass.trim()}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const protectedBytes = await protectPdfWithPassword(pdfBytes, protectPass);
                          triggerBlobDownload(
                            new Blob([protectedBytes.slice()], { type: 'application/pdf' }),
                            `protected-${fileName}`
                          );
                          onRecordProject({
                            name: `protected-${fileName}`,
                            kind: 'pdf',
                            action: 'Password Protect PDF',
                            inputFormat: 'PDF',
                            outputFormat: 'Encrypted PDF',
                            sizeBytes: protectedBytes.byteLength,
                          });
                          onNotify('success', 'Protected PDF exported', 'Password encryption applied.');
                        } catch (err) {
                          onNotify('error', 'Protection failed', (err as Error).message);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 disabled:opacity-40"
                    >
                      Encrypt & Download
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
                  <div className="flex items-center gap-2">
                    <Unlock className="w-4 h-4" aria-hidden="true" />
                    <h2 className="text-sm font-display font-semibold">
                      Unlock Authorized PDF
                    </h2>
                  </div>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Only unlock PDFs you own or are authorized to access by supplying the valid password.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={unlockPass}
                      onChange={(e) => setUnlockPass(e.target.value)}
                      placeholder="Enter authorized password"
                      aria-label="Authorized password to unlock PDF"
                      className="flex-1 h-9 px-3 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    />
                    <button
                      type="button"
                      disabled={busy || !unlockPass}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          const unlocked = await unlockPdfWithPassword(pdfBytes, unlockPass);
                          await applyAndCommit(unlocked, 'Unlock PDF', `unlocked-${fileName}`);
                        } catch (err) {
                          onNotify('error', 'Unlock failed', (err as Error).message);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40"
                    >
                      Unlock PDF
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
                  <h2 className="text-sm font-display font-semibold">PDF Metadata Viewer & Editor</h2>
                  <div className="grid grid-cols-1 gap-2.5 text-xs">
                    <label>
                      Title
                      <input
                        type="text"
                        value={metadata.title}
                        onChange={(e) => setMetadata({ ...metadata, title: e.target.value })}
                        className="w-full h-8 px-2.5 mt-1 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </label>
                    <label>
                      Author
                      <input
                        type="text"
                        value={metadata.author}
                        onChange={(e) => setMetadata({ ...metadata, author: e.target.value })}
                        className="w-full h-8 px-2.5 mt-1 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </label>
                    <label>
                      Subject
                      <input
                        type="text"
                        value={metadata.subject}
                        onChange={(e) => setMetadata({ ...metadata, subject: e.target.value })}
                        className="w-full h-8 px-2.5 mt-1 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        const updated = await updatePdfMetadata(pdfBytes, metadata);
                        await applyAndCommit(updated, 'Update PDF Metadata');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="w-full py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    Save Metadata
                  </button>
                </div>
              </div>
            )}

            {/* PDF <-> IMAGES PANEL */}
            {mode === 'images' && (
              <div className="space-y-4">
                {pdfBytes && (
                  <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
                    <h2 className="text-sm font-display font-semibold">Export PDF Pages to Images</h2>
                    <div className="flex gap-2">
                      <select
                        value={imageConvertFormat}
                        onChange={(e) => setImageConvertFormat(e.target.value as 'png' | 'jpeg')}
                        className="flex-1 h-9 px-2.5 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                      >
                        <option value="png">PNG (Lossless)</option>
                        <option value="jpeg">JPG (Compact Photo)</option>
                      </select>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            const items = await pdfPagesToImageBlobs(pdfBytes, imageConvertFormat, 2);
                            if (items.length === 1) {
                              triggerBlobDownload(
                                items[0].blob,
                                `${fileName.replace(/\.pdf$/i, '')}-page-1.${imageConvertFormat}`
                              );
                            } else {
                              const zip = new JSZip();
                              items.forEach((it) => {
                                zip.file(`page-${it.page}.${imageConvertFormat}`, it.blob);
                              });
                              const zipBlob = await zip.generateAsync({ type: 'blob' });
                              triggerBlobDownload(
                                zipBlob,
                                `${fileName.replace(/\.pdf$/i, '')}-images.zip`
                              );
                            }
                            onRecordProject({
                              name: `${fileName} (${items.length} images)`,
                              kind: 'pdf',
                              action: `PDF to ${imageConvertFormat.toUpperCase()}`,
                              inputFormat: 'PDF',
                              outputFormat: imageConvertFormat.toUpperCase(),
                              sizeBytes: pdfBytes.byteLength,
                            });
                            onNotify('success', 'Images exported', `Rendered ${items.length} page(s).`);
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                      >
                        Export Pages
                      </button>
                    </div>
                  </div>
                )}

                <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-display font-semibold">Convert Images to PDF</h2>
                    <select
                      value={imagePaperSize}
                      onChange={(e) =>
                        setImagePaperSize(e.target.value as Exclude<PaperSize, 'Custom'>)
                      }
                      aria-label="Target paper size"
                      className="h-8 px-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                    >
                      <option value="A4">A4</option>
                      <option value="Letter">Letter</option>
                      <option value="Legal">Legal</option>
                    </select>
                  </div>
                  <FileDropzone
                    accept=".png,.jpg,.jpeg,.webp,image/*"
                    multiple
                    label="Select one or more images to assemble into a PDF"
                    hint="Supports PNG, JPG, and WEBP"
                    compact
                    onFiles={async (files) => {
                      setBusy(true);
                      try {
                        const encoded: Array<{ bytes: Uint8Array; mime: 'image/png' | 'image/jpeg' }> = [];
                        for (const f of files) {
                          const url = URL.createObjectURL(f);
                          const img = new Image();
                          await new Promise<void>((res, rej) => {
                            img.onload = () => res();
                            img.onerror = () => rej(new Error(`Invalid image ${f.name}`));
                            img.src = url;
                          });
                          const c = document.createElement('canvas');
                          c.width = img.naturalWidth;
                          c.height = img.naturalHeight;
                          c.getContext('2d')!.drawImage(img, 0, 0);
                          URL.revokeObjectURL(url);
                          const blob = await new Promise<Blob>((res) =>
                            c.toBlob((b) => res(b!), 'image/jpeg', 0.92)
                          );
                          encoded.push({
                            bytes: new Uint8Array(await blob.arrayBuffer()),
                            mime: 'image/jpeg',
                          });
                        }
                        const out = await imagesToPdfBytes(encoded, imagePaperSize);
                        await applyAndCommit(out, 'Images to PDF', 'images-bundle.pdf');
                        setMode('viewer');
                      } catch (err) {
                        onNotify('error', 'Conversion failed', (err as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
