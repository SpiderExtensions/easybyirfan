import { useRef, useState } from 'react';
import { Download, Play, RotateCw, Trash2, XCircle } from 'lucide-react';
import JSZip from 'jszip';
import type { ProjectRecord } from '../../types/workspace';
import { compressPdfBytes, imagesToPdfBytes, mergePdfFiles } from '../../utils/pdfEngine';
import { formatBytes, triggerBlobDownload } from '../../utils/formatters';
import { FileDropzone } from '../FileDropzone';

type BatchMode =
  | 'batch-img-resize'
  | 'batch-img-compress'
  | 'batch-img-convert'
  | 'batch-img-pdf'
  | 'batch-pdf-merge'
  | 'batch-pdf-compress';

type ItemStatus = 'pending' | 'processing' | 'completed' | 'failed';

interface BatchItem {
  id: string;
  file: File;
  status: ItemStatus;
  error?: string;
  outputBlob?: Blob;
  outputName?: string;
}

interface BatchStudioProps {
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
  onRecordProject: (project: Omit<ProjectRecord, 'id' | 'createdAt' | 'updatedAt'>) => void;
}

export function BatchStudio({ onNotify, onRecordProject }: BatchStudioProps) {
  const [mode, setMode] = useState<BatchMode>('batch-img-compress');
  const [items, setItems] = useState<BatchItem[]>([]);
  const [running, setRunning] = useState(false);

  // Batch parameters
  const [targetWidth, setTargetWidth] = useState(1280);
  const [targetFormat, setTargetFormat] = useState<'jpeg' | 'png' | 'webp'>('jpeg');
  const [qualityPct, setQualityPct] = useState(75);
  const [combinedOutput, setCombinedOutput] = useState<{ blob: Blob; name: string } | null>(null);

  const cancelRef = useRef(false);

  const isPdfMode = mode === 'batch-pdf-merge' || mode === 'batch-pdf-compress';

  const handleAddFiles = (files: File[]) => {
    const newItems: BatchItem[] = files.map((file) => ({
      id: `${file.name}-${Date.now()}-${Math.random()}`,
      file,
      status: 'pending',
    }));
    setItems((prev) => [...prev, ...newItems]);
    setCombinedOutput(null);
  };

  const processSingleImage = async (file: File): Promise<{ blob: Blob; name: string }> => {
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
      throw new Error(`Expected image file, got .${ext}`);
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    await new Promise<void>((res, rej) => {
      img.onload = () => res();
      img.onerror = () => rej(new Error('Could not decode image'));
      img.src = url;
    });
    const c = document.createElement('canvas');
    if (mode === 'batch-img-resize') {
      const w = Math.max(16, targetWidth);
      const h = Math.round((w / img.naturalWidth) * img.naturalHeight);
      c.width = w;
      c.height = h;
    } else {
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
    }
    const ctx = c.getContext('2d')!;
    const outFmt = mode === 'batch-img-convert' ? targetFormat : 'jpeg';
    if (outFmt === 'jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
    }
    ctx.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);

    const blob = await new Promise<Blob>((res, rej) =>
      c.toBlob(
        (b) => (b ? res(b) : rej(new Error('Canvas encoding failed'))),
        `image/${outFmt}`,
        qualityPct / 100
      )
    );
    const base = file.name.replace(/\.[^.]+$/, '');
    return { blob, name: `${base}.${outFmt === 'jpeg' ? 'jpg' : outFmt}` };
  };

  const runQueue = async (onlyFailed = false) => {
    if (items.length === 0) return;
    cancelRef.current = false;
    setRunning(true);
    setCombinedOutput(null);

    try {
      if (mode === 'batch-pdf-merge') {
        const validBuffers: Uint8Array[] = [];
        for (let i = 0; i < items.length; i++) {
          if (cancelRef.current) break;
          setItems((prev) =>
            prev.map((it, idx) => (idx === i ? { ...it, status: 'processing', error: undefined } : it))
          );
          try {
            const bytes = new Uint8Array(await items[i].file.arrayBuffer());
            validBuffers.push(bytes);
            setItems((prev) =>
              prev.map((it, idx) => (idx === i ? { ...it, status: 'completed' } : it))
            );
          } catch (err) {
            setItems((prev) =>
              prev.map((it, idx) =>
                idx === i ? { ...it, status: 'failed', error: (err as Error).message } : it
              )
            );
          }
          await new Promise((r) => setTimeout(r, 0));
        }
        if (validBuffers.length > 0 && !cancelRef.current) {
          const merged = await mergePdfFiles(validBuffers);
          const blob = new Blob([merged.slice()], { type: 'application/pdf' });
          setCombinedOutput({ blob, name: 'batch-merged.pdf' });
          onRecordProject({
            name: 'batch-merged.pdf',
            kind: 'batch',
            action: `Batch PDF Merge (${validBuffers.length} files)`,
            inputFormat: 'PDF',
            outputFormat: 'PDF',
            sizeBytes: blob.size,
          });
          onNotify('success', 'Batch merge complete', `${validBuffers.length} PDFs merged.`);
        }
        return;
      }

      if (mode === 'batch-img-pdf') {
        const imgs: Array<{ bytes: Uint8Array; mime: 'image/jpeg' }> = [];
        for (let i = 0; i < items.length; i++) {
          if (cancelRef.current) break;
          setItems((prev) =>
            prev.map((it, idx) => (idx === i ? { ...it, status: 'processing', error: undefined } : it))
          );
          try {
            const res = await processSingleImage(items[i].file);
            imgs.push({ bytes: new Uint8Array(await res.blob.arrayBuffer()), mime: 'image/jpeg' });
            setItems((prev) =>
              prev.map((it, idx) => (idx === i ? { ...it, status: 'completed' } : it))
            );
          } catch (err) {
            setItems((prev) =>
              prev.map((it, idx) =>
                idx === i ? { ...it, status: 'failed', error: (err as Error).message } : it
              )
            );
          }
          await new Promise((r) => setTimeout(r, 0));
        }
        if (imgs.length > 0 && !cancelRef.current) {
          const pdfBytes = await imagesToPdfBytes(imgs, 'A4');
          const blob = new Blob([pdfBytes.slice()], { type: 'application/pdf' });
          setCombinedOutput({ blob, name: 'batch-images.pdf' });
          onRecordProject({
            name: 'batch-images.pdf',
            kind: 'batch',
            action: `Batch Images to PDF (${imgs.length} images)`,
            inputFormat: 'IMAGE',
            outputFormat: 'PDF',
            sizeBytes: blob.size,
          });
          onNotify('success', 'Batch PDF created', `${imgs.length} images combined.`);
        }
        return;
      }

      // Per-file operations (Resize, Compress, Format Convert, Batch PDF Compress)
      const completedFiles: Array<{ name: string; blob: Blob }> = [];
      for (let i = 0; i < items.length; i++) {
        if (cancelRef.current) break;
        const current = items[i];
        if (onlyFailed && current.status !== 'failed') {
          if (current.outputBlob && current.outputName) {
            completedFiles.push({ name: current.outputName, blob: current.outputBlob });
          }
          continue;
        }
        setItems((prev) =>
          prev.map((it, idx) => (idx === i ? { ...it, status: 'processing', error: undefined } : it))
        );
        try {
          let out: { blob: Blob; name: string };
          if (mode === 'batch-pdf-compress') {
            const bytes = new Uint8Array(await current.file.arrayBuffer());
            const compressed = await compressPdfBytes(bytes, 'standard');
            out = {
              blob: new Blob([compressed.slice()], { type: 'application/pdf' }),
              name: `compressed-${current.file.name}`,
            };
          } else {
            out = await processSingleImage(current.file);
          }
          completedFiles.push(out);
          setItems((prev) =>
            prev.map((it, idx) =>
              idx === i
                ? { ...it, status: 'completed', outputBlob: out.blob, outputName: out.name }
                : it
            )
          );
        } catch (err) {
          setItems((prev) =>
            prev.map((it, idx) =>
              idx === i ? { ...it, status: 'failed', error: (err as Error).message } : it
            )
          );
        }
        await new Promise((r) => setTimeout(r, 0));
      }

      if (completedFiles.length > 0 && !cancelRef.current) {
        if (completedFiles.length === 1) {
          setCombinedOutput(completedFiles[0]);
        } else {
          const zip = new JSZip();
          completedFiles.forEach((f) => zip.file(f.name, f.blob));
          const zipBlob = await zip.generateAsync({ type: 'blob' });
          setCombinedOutput({ blob: zipBlob, name: `easy-enterprise-${mode}.zip` });
        }
        onRecordProject({
          name: `Batch (${completedFiles.length} files)`,
          kind: 'batch',
          action: mode,
          inputFormat: isPdfMode ? 'PDF' : 'IMAGE',
          outputFormat: completedFiles.length > 1 ? 'ZIP' : 'FILE',
          sizeBytes: completedFiles.reduce((s, f) => s + f.blob.size, 0),
        });
        onNotify('success', 'Batch finished', `${completedFiles.length} file(s) completed.`);
      }
    } finally {
      setRunning(false);
    }
  };

  const hasFailed = items.some((i) => i.status === 'failed');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-bold text-zinc-950 dark:text-white">
            Batch Processing Studio
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Queue multiple images or PDFs, track each file&apos;s status, retry failures, and download a ZIP or merged output.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {running && (
            <button
              type="button"
              onClick={() => {
                cancelRef.current = true;
              }}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400"
            >
              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
              Cancel Queue
            </button>
          )}
          {hasFailed && !running && (
            <button
              type="button"
              onClick={() => runQueue(true)}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700"
            >
              <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry Failed
            </button>
          )}
          <button
            type="button"
            disabled={items.length === 0 || running}
            onClick={() => runQueue(false)}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 disabled:opacity-40"
          >
            <Play className="w-3.5 h-3.5" aria-hidden="true" />
            {running ? 'Processing...' : `Run Batch (${items.length})`}
          </button>
        </div>
      </div>

      {/* Operation selector */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {[
          { id: 'batch-img-resize', label: 'Batch Image Resize' },
          { id: 'batch-img-compress', label: 'Batch Image Compress' },
          { id: 'batch-img-convert', label: 'Batch Format Convert' },
          { id: 'batch-img-pdf', label: 'Batch Images → PDF' },
          { id: 'batch-pdf-merge', label: 'Batch PDF Merge' },
          { id: 'batch-pdf-compress', label: 'Batch PDF Compress' },
        ].map((op) => (
          <button
            key={op.id}
            type="button"
            disabled={running}
            onClick={() => {
              setMode(op.id as BatchMode);
              setCombinedOutput(null);
            }}
            className={`p-3 rounded-xl border text-xs font-medium text-left transition-colors ${
              mode === op.id
                ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'
            }`}
          >
            {op.label}
          </button>
        ))}
      </div>

      {/* Options bar */}
      {!isPdfMode && (
        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-wrap items-center gap-4 text-xs">
          {mode === 'batch-img-resize' && (
            <label className="flex items-center gap-2">
              Target Width (px)
              <input
                type="number"
                min={64}
                max={4000}
                value={targetWidth}
                onChange={(e) => setTargetWidth(Number(e.target.value))}
                className="w-24 h-8 px-2 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono"
              />
            </label>
          )}
          {mode === 'batch-img-convert' && (
            <label className="flex items-center gap-2">
              Target Format
              <select
                value={targetFormat}
                onChange={(e) => setTargetFormat(e.target.value as 'jpeg' | 'png' | 'webp')}
                className="h-8 px-2 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
              >
                <option value="jpeg">JPG</option>
                <option value="png">PNG</option>
                <option value="webp">WEBP</option>
              </select>
            </label>
          )}
          <label className="flex items-center gap-2">
            Quality ({qualityPct}%)
            <input
              type="range"
              min={25}
              max={100}
              value={qualityPct}
              onChange={(e) => setQualityPct(Number(e.target.value))}
              className="w-32 accent-zinc-900 dark:accent-white"
            />
          </label>
        </div>
      )}

      <FileDropzone
        accept={isPdfMode ? '.pdf,application/pdf' : '.png,.jpg,.jpeg,.webp,image/*'}
        multiple
        label={
          isPdfMode
            ? 'Drop multiple PDFs into the batch queue'
            : 'Drop multiple images into the batch queue'
        }
        hint="Files are processed sequentially without freezing your browser"
        onFiles={handleAddFiles}
      />

      {combinedOutput && (
        <div className="p-4 rounded-xl border border-emerald-300/60 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/20 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs">
            <strong className="block text-emerald-900 dark:text-emerald-200">
              Batch Output Ready: {combinedOutput.name}
            </strong>
            <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
              {formatBytes(combinedOutput.blob.size)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => triggerBlobDownload(combinedOutput.blob, combinedOutput.name)}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Download Output
          </button>
        </div>
      )}

      {items.length > 0 && (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-x-auto">
          <div className="px-4 py-2.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs">
            <span className="font-semibold">Queue Items ({items.length})</span>
            <button
              type="button"
              disabled={running}
              onClick={() => {
                setItems([]);
                setCombinedOutput(null);
              }}
              className="text-zinc-500 hover:text-zinc-900 dark:hover:text-white disabled:opacity-40"
            >
              Clear Queue
            </button>
          </div>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-500">
                <th className="py-2.5 px-4">File</th>
                <th className="py-2.5 px-4 text-right">Input Size</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="py-2.5 px-4 font-medium max-w-[240px] truncate">{item.file.name}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-zinc-500">
                    {formatBytes(item.file.size)}
                  </td>
                  <td className="py-2.5 px-4">
                    <span
                      className={`font-medium capitalize ${
                        item.status === 'completed'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : item.status === 'failed'
                            ? 'text-red-600 dark:text-red-400'
                            : item.status === 'processing'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-zinc-500'
                      }`}
                    >
                      {item.status}
                    </span>
                    {item.error && <span className="ml-2 text-red-500">({item.error})</span>}
                  </td>
                  <td className="py-2.5 px-4 text-right whitespace-nowrap">
                    {item.outputBlob && item.outputName && (
                      <button
                        type="button"
                        onClick={() => triggerBlobDownload(item.outputBlob!, item.outputName!)}
                        className="px-2 py-1 text-[11px] rounded border border-zinc-200 dark:border-zinc-700 mr-1.5"
                      >
                        Download
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={running}
                      onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                      aria-label={`Remove ${item.file.name}`}
                      className="p-1 text-zinc-400 hover:text-red-600 disabled:opacity-30"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
