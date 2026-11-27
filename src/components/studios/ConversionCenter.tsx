import { useState } from 'react';
import { ArrowRight, Download } from 'lucide-react';
import JSZip from 'jszip';
import type { PaperSize, ProjectRecord } from '../../types/workspace';
import { generatePdfFromText, parseDocxToHtmlAndText, stripHtmlToParagraphs } from '../../utils/documentEngine';
import { imagesToPdfBytes, pdfPagesToImageBlobs } from '../../utils/pdfEngine';
import { formatBytes, triggerBlobDownload, validateFileSelection } from '../../utils/formatters';
import { FileDropzone } from '../FileDropzone';

type ConversionPair =
  | 'img-to-pdf'
  | 'pdf-to-jpg'
  | 'pdf-to-png'
  | 'img-to-png'
  | 'img-to-jpg'
  | 'img-to-webp'
  | 'txt-to-pdf'
  | 'html-to-pdf'
  | 'docx-to-pdf';

const CONVERSION_OPTIONS: Array<{
  id: ConversionPair;
  label: string;
  inputExt: string[];
  from: string;
  to: string;
}> = [
  { id: 'img-to-pdf', label: 'JPG / PNG / WEBP → PDF', inputExt: ['jpg', 'jpeg', 'png', 'webp'], from: 'IMAGE', to: 'PDF' },
  { id: 'pdf-to-jpg', label: 'PDF → JPG', inputExt: ['pdf'], from: 'PDF', to: 'JPG' },
  { id: 'pdf-to-png', label: 'PDF → PNG', inputExt: ['pdf'], from: 'PDF', to: 'PNG' },
  { id: 'img-to-png', label: 'JPG / WEBP → PNG', inputExt: ['jpg', 'jpeg', 'webp', 'png'], from: 'IMAGE', to: 'PNG' },
  { id: 'img-to-jpg', label: 'PNG / WEBP → JPG', inputExt: ['png', 'webp', 'jpg', 'jpeg'], from: 'IMAGE', to: 'JPG' },
  { id: 'img-to-webp', label: 'JPG / PNG → WEBP', inputExt: ['jpg', 'jpeg', 'png', 'webp'], from: 'IMAGE', to: 'WEBP' },
  { id: 'txt-to-pdf', label: 'TXT → PDF', inputExt: ['txt'], from: 'TXT', to: 'PDF' },
  { id: 'html-to-pdf', label: 'HTML → PDF', inputExt: ['html', 'htm'], from: 'HTML', to: 'PDF' },
  { id: 'docx-to-pdf', label: 'DOCX → PDF', inputExt: ['docx'], from: 'DOCX', to: 'PDF' },
];

interface ConversionCenterProps {
  defaultPaperSize: PaperSize;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
  onRecordProject: (project: Omit<ProjectRecord, 'id' | 'createdAt' | 'updatedAt'>) => void;
}

export function ConversionCenter({
  defaultPaperSize,
  onNotify,
  onRecordProject,
}: ConversionCenterProps) {
  const [selectedPair, setSelectedPair] = useState<ConversionPair>('img-to-pdf');
  const [progress, setProgress] = useState(0);
  const [converting, setConverting] = useState(false);
  const [lastResult, setLastResult] = useState<{
    name: string;
    from: string;
    to: string;
    inSize: number;
    outSize: number;
    blob: Blob;
  } | null>(null);

  const activeSpec = CONVERSION_OPTIONS.find((o) => o.id === selectedPair)!;

  const runConversion = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const v = validateFileSelection(file, activeSpec.inputExt);
    if (!v.valid) {
      onNotify('error', 'Wrong file format', v.error);
      return;
    }

    setConverting(true);
    setProgress(20);
    setLastResult(null);

    try {
      let outBlob: Blob;
      let outName: string;
      const base = file.name.replace(/\.[^.]+$/, '');
      const paper: Exclude<PaperSize, 'Custom'> =
        defaultPaperSize === 'Custom' ? 'A4' : defaultPaperSize;

      if (selectedPair === 'img-to-pdf') {
        const imgs: Array<{ bytes: Uint8Array; mime: 'image/jpeg' }> = [];
        for (let i = 0; i < files.length; i++) {
          const url = URL.createObjectURL(files[i]);
          const img = new Image();
          await new Promise<void>((res, rej) => {
            img.onload = () => res();
            img.onerror = () => rej(new Error(`Could not decode ${files[i].name}`));
            img.src = url;
          });
          const c = document.createElement('canvas');
          c.width = img.naturalWidth;
          c.height = img.naturalHeight;
          c.getContext('2d')!.drawImage(img, 0, 0);
          URL.revokeObjectURL(url);
          const jpgBlob = await new Promise<Blob>((res) =>
            c.toBlob((b) => res(b!), 'image/jpeg', 0.92)
          );
          imgs.push({ bytes: new Uint8Array(await jpgBlob.arrayBuffer()), mime: 'image/jpeg' });
          setProgress(20 + Math.round(((i + 1) / files.length) * 60));
        }
        const pdfBytes = await imagesToPdfBytes(imgs, paper);
        outBlob = new Blob([pdfBytes.slice()], { type: 'application/pdf' });
        outName = `${base}.pdf`;
      } else if (selectedPair === 'pdf-to-jpg' || selectedPair === 'pdf-to-png') {
        const fmt = selectedPair === 'pdf-to-jpg' ? 'jpeg' : 'png';
        const bytes = new Uint8Array(await file.arrayBuffer());
        setProgress(45);
        const pages = await pdfPagesToImageBlobs(bytes, fmt, 2);
        setProgress(85);
        if (pages.length === 1) {
          outBlob = pages[0].blob;
          outName = `${base}.${fmt === 'jpeg' ? 'jpg' : 'png'}`;
        } else {
          const zip = new JSZip();
          pages.forEach((p) => zip.file(`page-${p.page}.${fmt === 'jpeg' ? 'jpg' : 'png'}`, p.blob));
          outBlob = await zip.generateAsync({ type: 'blob' });
          outName = `${base}-${fmt}.zip`;
        }
      } else if (
        selectedPair === 'img-to-png' ||
        selectedPair === 'img-to-jpg' ||
        selectedPair === 'img-to-webp'
      ) {
        const targetFmt =
          selectedPair === 'img-to-png'
            ? 'png'
            : selectedPair === 'img-to-jpg'
              ? 'jpeg'
              : 'webp';
        const url = URL.createObjectURL(file);
        const img = new Image();
        await new Promise<void>((res, rej) => {
          img.onload = () => res();
          img.onerror = () => rej(new Error('Image load error'));
          img.src = url;
        });
        const c = document.createElement('canvas');
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const ctx = c.getContext('2d')!;
        if (targetFmt === 'jpeg') {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, c.width, c.height);
        }
        ctx.drawImage(img, 0, 0);
        URL.revokeObjectURL(url);
        setProgress(70);
        outBlob = await new Promise<Blob>((res) =>
          c.toBlob((b) => res(b!), `image/${targetFmt}`, 0.92)
        );
        outName = `${base}.${targetFmt === 'jpeg' ? 'jpg' : targetFmt}`;
      } else if (selectedPair === 'txt-to-pdf' || selectedPair === 'html-to-pdf') {
        const raw = await file.text();
        const text =
          selectedPair === 'html-to-pdf' ? stripHtmlToParagraphs(raw).join('\n') : raw;
        const pdfBytes = generatePdfFromText(
          text,
          {
            paperSize: paper,
            customWidthMm: 210,
            customHeightMm: 297,
            orientation: 'portrait',
            marginMm: 18,
            fontSizePt: 11,
          },
          base
        );
        outBlob = new Blob([pdfBytes.slice()], { type: 'application/pdf' });
        outName = `${base}.pdf`;
      } else {
        // docx-to-pdf
        const parsed = await parseDocxToHtmlAndText(await file.arrayBuffer());
        setProgress(65);
        const pdfBytes = generatePdfFromText(
          parsed.text,
          {
            paperSize: paper,
            customWidthMm: 210,
            customHeightMm: 297,
            orientation: 'portrait',
            marginMm: 18,
            fontSizePt: 11,
          },
          base
        );
        outBlob = new Blob([pdfBytes.slice()], { type: 'application/pdf' });
        outName = `${base}.pdf`;
      }

      setProgress(100);
      setLastResult({
        name: outName,
        from: activeSpec.from,
        to: activeSpec.to,
        inSize: files.reduce((s, f) => s + f.size, 0),
        outSize: outBlob.size,
        blob: outBlob,
      });
      triggerBlobDownload(outBlob, outName);
      onRecordProject({
        name: outName,
        kind: 'conversion',
        action: `${activeSpec.from} to ${activeSpec.to}`,
        inputFormat: activeSpec.from,
        outputFormat: activeSpec.to,
        sizeBytes: outBlob.size,
      });
      onNotify('success', 'Conversion complete', `${outName} downloaded (${formatBytes(outBlob.size)})`);
    } catch (err) {
      onNotify('error', 'Conversion failed', (err as Error).message);
    } finally {
      setConverting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="border-b border-zinc-200 dark:border-zinc-800 pb-4">
        <h1 className="text-xl sm:text-2xl font-display font-bold text-zinc-950 dark:text-white">
          File Conversion Center
        </h1>
        <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
          Convert locally between PDF, JPG, PNG, WEBP, TXT, HTML, and DOCX with instant download.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {CONVERSION_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => {
              setSelectedPair(opt.id);
              setLastResult(null);
              setProgress(0);
            }}
            className={`p-3.5 rounded-xl border text-left transition-colors ${
              selectedPair === opt.id
                ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-zinc-400'
            }`}
          >
            <div className="text-xs font-semibold">{opt.label}</div>
            <div
              className={`text-[11px] font-mono mt-1 ${
                selectedPair === opt.id ? 'text-zinc-300 dark:text-zinc-600' : 'text-zinc-500'
              }`}
            >
              Accepts: {opt.inputExt.map((e) => `.${e}`).join(', ')}
            </div>
          </button>
        ))}
      </div>

      <FileDropzone
        accept={activeSpec.inputExt.map((e) => `.${e}`).join(',')}
        multiple={selectedPair === 'img-to-pdf'}
        label={`Upload ${activeSpec.from} file to convert to ${activeSpec.to}`}
        hint={`Supported extensions: ${activeSpec.inputExt.map((e) => `.${e}`).join(', ')}`}
        onFiles={runConversion}
      />

      {(converting || progress > 0) && (
        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium">
              {converting ? 'Converting locally...' : 'Conversion ready'}
            </span>
            <span className="font-mono tabular-nums">{progress}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
            <div
              className="h-full bg-zinc-950 dark:bg-white transition-all duration-150"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {lastResult && (
        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-semibold">{lastResult.name}</div>
            <div className="text-xs font-mono tabular-nums text-zinc-500 flex items-center gap-2">
              <span>{lastResult.from} ({formatBytes(lastResult.inSize)})</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lastResult.to} ({formatBytes(lastResult.outSize)})</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => triggerBlobDownload(lastResult.blob, lastResult.name)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download Again
          </button>
        </div>
      )}
    </div>
  );
}
