import { useRef, useState } from 'react';
import { Copy, Download, FileText, Loader2, Sparkles, XCircle } from 'lucide-react';
import { createWorker, type Worker } from 'tesseract.js';
import type { LanguageCode, ProjectRecord } from '../../types/workspace';
import { createSampleDocumentScanDataUrl } from '../../utils/imageEngine';
import { generateDocxFromPagesText } from '../../utils/documentEngine';
import { getPdfJs } from '../../utils/pdfEngine';
import { triggerBlobDownload, validateFileSelection } from '../../utils/formatters';
import { FileDropzone } from '../FileDropzone';

interface OcrStudioProps {
  defaultLanguage: LanguageCode;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
  onRecordProject: (project: Omit<ProjectRecord, 'id' | 'createdAt' | 'updatedAt'>) => void;
}

export function OcrStudio({ defaultLanguage, onNotify, onRecordProject }: OcrStudioProps) {
  const [lang, setLang] = useState<'eng' | 'ben'>(defaultLanguage === 'bn' ? 'ben' : 'eng');
  const [sourceName, setSourceName] = useState('');
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [extractedText, setExtractedText] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [statusLabel, setStatusLabel] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [langWarning, setLangWarning] = useState<string | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const cancelledRef = useRef(false);

  const runOcrOnImageSources = async (
    sources: Array<{ label: string; src: string | HTMLCanvasElement }>,
    name: string,
    inputFormat: string
  ) => {
    cancelledRef.current = false;
    setIsProcessing(true);
    setProgressPct(2);
    setLangWarning(null);
    setStatusLabel(`Initializing ${lang === 'ben' ? 'Bengali' : 'English'} OCR engine...`);

    let worker: Worker | null = null;
    try {
      worker = await createWorker(lang, 1, {
        logger: (m) => {
          if (m.status === 'recognizing text' && typeof m.progress === 'number') {
            setProgressPct(Math.round(m.progress * 100));
            setStatusLabel(`Recognizing text (${Math.round(m.progress * 100)}%)`);
          } else if (m.status) {
            setStatusLabel(m.status);
          }
        },
      });
      workerRef.current = worker;

      const chunks: string[] = [];
      for (let i = 0; i < sources.length; i++) {
        if (cancelledRef.current) break;
        setStatusLabel(`Processing ${sources[i].label} (${i + 1}/${sources.length})...`);
        const res = await worker.recognize(sources[i].src);
        chunks.push(
          sources.length > 1
            ? `--- ${sources[i].label} ---\n${res.data.text.trim()}`
            : res.data.text.trim()
        );
      }

      if (cancelledRef.current) {
        onNotify('info', 'OCR cancelled', 'Processing stopped by user.');
        return;
      }

      const finalText = chunks.join('\n\n').trim();
      setExtractedText(finalText || '(No readable text detected in this file.)');
      setProgressPct(100);
      setStatusLabel('Completed');

      onRecordProject({
        name: `${name}.txt`,
        kind: 'ocr',
        action: `${lang.toUpperCase()} OCR (${sources.length} page${sources.length > 1 ? 's' : ''})`,
        inputFormat,
        outputFormat: 'TXT',
        sizeBytes: new Blob([finalText]).size,
        previewText: finalText.slice(0, 120),
      });
      onNotify('success', 'Text extracted', `Extracted ${finalText.length} characters.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'OCR initialization failed.';
      if (lang === 'ben') {
        setLangWarning(
          'Bengali (ben) OCR language data could not be loaded in this environment (network/offline restriction). Switch to English OCR or verify internet access to Tesseract traineddata.'
        );
      }
      onNotify('error', 'OCR failed', msg);
    } finally {
      if (worker) {
        await worker.terminate().catch(() => {});
      }
      workerRef.current = null;
      setIsProcessing(false);
    }
  };

  const handleCancel = async () => {
    cancelledRef.current = true;
    if (workerRef.current) {
      await workerRef.current.terminate().catch(() => {});
      workerRef.current = null;
    }
    setIsProcessing(false);
    setStatusLabel('Cancelled');
  };

  const handleFiles = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const v = validateFileSelection(file, ['png', 'jpg', 'jpeg', 'webp', 'pdf']);
    if (!v.valid) {
      onNotify('error', 'Unsupported file for OCR', v.error);
      return;
    }

    setSourceName(file.name);
    const ext = file.name.split('.').pop()?.toLowerCase();

    if (ext === 'pdf') {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const pdfjs = await getPdfJs();
        const pdf = await pdfjs.getDocument({ data: bytes.slice() }).promise;
        const canvases: Array<{ label: string; src: HTMLCanvasElement }> = [];
        const maxPages = Math.min(pdf.numPages, 15);
        for (let i = 1; i <= maxPages; i++) {
          const page = await pdf.getPage(i);
          const viewport = page.getViewport({ scale: 1.75 });
          const c = document.createElement('canvas');
          c.width = Math.floor(viewport.width);
          c.height = Math.floor(viewport.height);
          await page.render({ canvasContext: c.getContext('2d')!, viewport, canvas: c }).promise;
          if (i === 1) setPreviewDataUrl(c.toDataURL('image/png'));
          canvases.push({ label: `Page ${i}`, src: c });
        }
        await pdf.cleanup();
        await runOcrOnImageSources(canvases, file.name, 'PDF');
      } catch (err) {
        onNotify('error', 'PDF OCR error', (err as Error).message);
      }
    } else {
      const url = URL.createObjectURL(file);
      setPreviewDataUrl(url);
      await runOcrOnImageSources([{ label: file.name, src: url }], file.name, ext?.toUpperCase() || 'IMG');
    }
  };

  const handleSampleOcr = async () => {
    const sampleUrl = createSampleDocumentScanDataUrl();
    setSourceName('sample-ocr-document.png');
    setPreviewDataUrl(sampleUrl);
    await runOcrOnImageSources([{ label: 'Sample Document', src: sampleUrl }], 'sample-ocr-document', 'PNG');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-bold text-zinc-950 dark:text-white">
            OCR & Text Extraction Studio
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Extract editable text from images and multi-page or scanned PDFs directly in your browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={lang}
            onChange={(e) => setLang(e.target.value as 'eng' | 'ben')}
            aria-label="OCR recognition language"
            disabled={isProcessing}
            className="h-9 px-3 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
          >
            <option value="eng">English OCR (eng)</option>
            <option value="ben">Bengali OCR (ben · Requires Traineddata)</option>
          </select>
          <button
            type="button"
            disabled={isProcessing}
            onClick={handleSampleOcr}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Test Sample Document
          </button>
        </div>
      </div>

      {lang === 'ben' && (
        <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-xs text-zinc-600 dark:text-zinc-300">
          <strong>Bengali OCR Notice:</strong> Bengali recognition downloads the Tesseract <code className="font-mono">ben</code> traineddata model from CDN if not cached locally. If your network blocks external language downloads, Easy Enterprise will report the limitation cleanly instead of returning fabricated text.
        </div>
      )}

      {langWarning && (
        <div className="p-3.5 rounded-xl border border-amber-300/60 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/20 text-xs text-amber-900 dark:text-amber-200">
          {langWarning}
        </div>
      )}

      <FileDropzone
        accept=".png,.jpg,.jpeg,.webp,.pdf,image/*,application/pdf"
        label="Upload an image or scanned PDF for OCR"
        hint="Supports PNG, JPG, WEBP, and single/multi-page PDFs (up to 15 pages per pass)"
        onFiles={handleFiles}
      />

      {isProcessing && (
        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-2 font-medium">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              {statusLabel || 'Running OCR...'}
            </span>
            <div className="flex items-center gap-3">
              <span className="font-mono tabular-nums">{progressPct}%</span>
              <button
                type="button"
                onClick={handleCancel}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 text-[11px]"
              >
                <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                Cancel
              </button>
            </div>
          </div>
          <div className="w-full h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
            <div
              className="h-full bg-zinc-950 dark:bg-white transition-all duration-150"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-2">
          <h2 className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
            Source Preview {sourceName ? `· ${sourceName}` : ''}
          </h2>
          {previewDataUrl ? (
            <img
              src={previewDataUrl}
              alt="OCR source document preview"
              className="w-full max-h-[380px] object-contain rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950"
            />
          ) : (
            <div className="h-64 rounded-lg border border-dashed border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-xs text-zinc-400">
              Preview will appear here
            </div>
          )}
        </div>

        <div className="lg:col-span-7 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
              Extracted Text ({extractedText.length} chars)
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!extractedText}
                onClick={async () => {
                  await navigator.clipboard.writeText(extractedText);
                  onNotify('success', 'Copied to clipboard');
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 disabled:opacity-40"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Copy Text
              </button>
              <button
                type="button"
                disabled={!extractedText}
                onClick={() => {
                  const blob = new Blob([extractedText], { type: 'text/plain;charset=utf-8' });
                  triggerBlobDownload(blob, `${sourceName || 'extracted'}.txt`);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Download TXT
              </button>
              <button
                type="button"
                disabled={!extractedText}
                onClick={async () => {
                  const blob = await generateDocxFromPagesText([extractedText], sourceName || 'OCR Extract');
                  triggerBlobDownload(blob, `${sourceName || 'extracted'}.docx`);
                  onNotify('success', 'DOCX exported', 'Extracted text saved as Word document.');
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 disabled:opacity-40"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                Export DOCX
              </button>
            </div>
          </div>

          <textarea
            value={extractedText}
            onChange={(e) => setExtractedText(e.target.value)}
            rows={14}
            aria-label="Extracted OCR text"
            placeholder="Upload an image/PDF or click 'Test Sample Document' to extract text..."
            className="w-full p-3.5 text-xs leading-relaxed font-mono rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100"
          />
        </div>
      </div>
    </div>
  );
}
