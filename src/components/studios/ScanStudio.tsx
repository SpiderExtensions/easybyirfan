import { useEffect, useRef, useState } from 'react';
import { Camera, Download, Plus, Sparkles, Trash2, VideoOff } from 'lucide-react';
import type { ProjectRecord } from '../../types/workspace';
import {
  applyScanEnhancement,
  createSampleDocumentScanDataUrl,
  loadImageFromUrl,
  type ScanFilterMode,
} from '../../utils/imageEngine';
import { imagesToPdfBytes } from '../../utils/pdfEngine';
import { formatBytes, triggerBlobDownload, validateFileSelection } from '../../utils/formatters';
import { FileDropzone } from '../FileDropzone';

interface ScanStudioProps {
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
  onRecordProject: (project: Omit<ProjectRecord, 'id' | 'createdAt' | 'updatedAt'>) => void;
}

interface ScannedPage {
  id: string;
  name: string;
  dataUrl: string;
}

export function ScanStudio({ onNotify, onRecordProject }: ScanStudioProps) {
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [sourceName, setSourceName] = useState('scan-page.png');
  const [filterMode, setFilterMode] = useState<ScanFilterMode>('bw');
  const [contrastBoost, setContrastBoost] = useState(28);
  const [shadowReduction, setShadowReduction] = useState(35);
  const [noiseReduction, setNoiseReduction] = useState(20);
  const [sharpen, setSharpen] = useState(25);
  const [perspectiveInset, setPerspectiveInset] = useState(6); // % margin trim / crop boundary

  const [scanQueue, setScanQueue] = useState<ScannedPage[]>([]);
  const [cameraActive, setCameraActive] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => () => stopCamera(), []);

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      onNotify('warning', 'Camera unavailable', 'Use the file dropzone or mobile camera upload instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      onNotify(
        'warning',
        'Camera access denied or missing',
        'Connect a camera or upload a document photo below.'
      );
    }
  };

  const captureFromCamera = async () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d')!.drawImage(v, 0, 0);
    const dataUrl = c.toDataURL('image/png');
    const loaded = await loadImageFromUrl(dataUrl);
    setImgEl(loaded);
    setSourceName(`camera-scan-${Date.now()}.png`);
    stopCamera();
    onNotify('success', 'Frame captured', 'Adjust contrast/perspective and add to scan queue.');
  };

  const handleUpload = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    const v = validateFileSelection(f, ['png', 'jpg', 'jpeg', 'webp']);
    if (!v.valid) {
      onNotify('error', 'Unsupported scan image', v.error);
      return;
    }
    const loaded = await loadImageFromUrl(URL.createObjectURL(f));
    setImgEl(loaded);
    setSourceName(f.name);
  };

  const handleSampleScan = async () => {
    const url = createSampleDocumentScanDataUrl();
    const loaded = await loadImageFromUrl(url);
    setImgEl(loaded);
    setSourceName('sample-document-photo.png');
    setPerspectiveInset(8);
    onNotify('success', 'Sample document photo loaded', 'Boundary crop and B&W enhancement applied.');
  };

  // Render enhanced preview
  useEffect(() => {
    if (!imgEl || !canvasRef.current) return;
    const c = canvasRef.current;
    const insetRatio = perspectiveInset / 100;
    const sx = Math.round(imgEl.naturalWidth * insetRatio);
    const sy = Math.round(imgEl.naturalHeight * insetRatio);
    const sw = Math.max(40, imgEl.naturalWidth - sx * 2);
    const sh = Math.max(40, imgEl.naturalHeight - sy * 2);

    const maxPreviewW = 1100;
    const scale = Math.min(1, maxPreviewW / sw);
    c.width = Math.round(sw * scale);
    c.height = Math.round(sh * scale);
    const ctx = c.getContext('2d')!;
    ctx.drawImage(imgEl, sx, sy, sw, sh, 0, 0, c.width, c.height);

    if (filterMode !== 'original') {
      applyScanEnhancement(c, filterMode, {
        contrastBoost,
        shadowReduction,
        noiseReduction,
        sharpen,
      });
    }
  }, [imgEl, filterMode, contrastBoost, shadowReduction, noiseReduction, sharpen, perspectiveInset]);

  const addCurrentToQueue = () => {
    if (!canvasRef.current) return;
    const dataUrl = canvasRef.current.toDataURL('image/jpeg', 0.92);
    setScanQueue((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random()}`, name: sourceName, dataUrl },
    ]);
    onNotify('success', 'Page added to scan queue');
  };

  const exportQueueAsPdf = async () => {
    const items =
      scanQueue.length > 0
        ? scanQueue
        : canvasRef.current
          ? [{ id: 'single', name: sourceName, dataUrl: canvasRef.current.toDataURL('image/jpeg', 0.92) }]
          : [];
    if (items.length === 0) {
      onNotify('warning', 'Nothing to export', 'Capture or upload at least one scanned page.');
      return;
    }
    const imgs: Array<{ bytes: Uint8Array; mime: 'image/jpeg' }> = [];
    for (const item of items) {
      const resp = await fetch(item.dataUrl);
      imgs.push({ bytes: new Uint8Array(await resp.arrayBuffer()), mime: 'image/jpeg' });
    }
    const pdfBytes = await imagesToPdfBytes(imgs, 'A4');
    const outName = `scanned-document-${items.length}p.pdf`;
    triggerBlobDownload(new Blob([pdfBytes.slice()], { type: 'application/pdf' }), outName);
    onRecordProject({
      name: outName,
      kind: 'scan',
      action: `Scan & Enhance (${items.length} page PDF)`,
      inputFormat: 'IMAGE',
      outputFormat: 'PDF',
      sizeBytes: pdfBytes.byteLength,
    });
    onNotify('success', 'Scan PDF exported', `${outName} (${formatBytes(pdfBytes.byteLength)})`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-bold text-zinc-950 dark:text-white">
            Scan & Enhance Studio
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Capture from camera or photo, clean shadows, sharpen text, and export a multi-page PDF.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={cameraActive ? stopCamera : startCamera}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            {cameraActive ? <VideoOff className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5" />}
            {cameraActive ? 'Stop Camera' : 'Scan from Camera'}
          </button>
          <button
            type="button"
            onClick={handleSampleScan}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Load Sample Scan
          </button>
          <button
            type="button"
            onClick={exportQueueAsPdf}
            disabled={!imgEl && scanQueue.length === 0}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export PDF ({scanQueue.length || (imgEl ? 1 : 0)})
          </button>
        </div>
      </div>

      {cameraActive && (
        <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-black space-y-3">
          <video ref={videoRef} className="w-full max-h-[380px] rounded-lg mx-auto" playsInline muted />
          <div className="flex justify-center">
            <button
              type="button"
              onClick={captureFromCamera}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-white text-zinc-950"
            >
              Capture Page
            </button>
          </div>
        </div>
      )}

      {!imgEl ? (
        <FileDropzone
          accept=".png,.jpg,.jpeg,.webp,image/*"
          capture="environment"
          label="Upload a photo of a document or capture with mobile camera"
          hint="Supports PNG, JPG, and WEBP"
          onFiles={handleUpload}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">Enhanced Document Preview</span>
              <button
                type="button"
                onClick={addCurrentToQueue}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add Page to Multi-Page Queue
              </button>
            </div>
            <div className="bg-zinc-100 dark:bg-zinc-950 p-3 rounded-lg flex justify-center">
              <canvas
                ref={canvasRef}
                data-testid="scan-preview-canvas"
                className="max-w-full max-h-[480px] object-contain shadow"
              />
            </div>

            {scanQueue.length > 0 && (
              <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
                <p className="text-xs font-semibold">Scanned Pages Queue ({scanQueue.length})</p>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {scanQueue.map((p, idx) => (
                    <div
                      key={p.id}
                      className="relative shrink-0 w-20 rounded-lg border border-zinc-200 dark:border-zinc-700 p-1 bg-zinc-50 dark:bg-zinc-950"
                    >
                      <img src={p.dataUrl} alt={`Scan page ${idx + 1}`} className="w-full h-24 object-cover rounded" />
                      <div className="flex items-center justify-between text-[10px] mt-1">
                        <span>P.{idx + 1}</span>
                        <button
                          type="button"
                          onClick={() => setScanQueue((q) => q.filter((x) => x.id !== p.id))}
                          aria-label={`Remove scan page ${idx + 1}`}
                          className="text-red-500"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-4 text-xs">
            <h2 className="text-sm font-display font-semibold">Scan Preset & Enhancements</h2>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'bw', label: 'Black & White Scan' },
                { id: 'grayscale', label: 'Grayscale Scan' },
                { id: 'enhanced', label: 'Color Enhance' },
                { id: 'original', label: 'Original' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setFilterMode(m.id as ScanFilterMode)}
                  className={`py-2 px-3 rounded-lg border font-medium ${
                    filterMode === m.id
                      ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                      : 'border-zinc-200 dark:border-zinc-700'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <label className="block">
              Boundary Trim / Perspective Margin ({perspectiveInset}%)
              <input
                type="range"
                min={0}
                max={20}
                value={perspectiveInset}
                onChange={(e) => setPerspectiveInset(Number(e.target.value))}
                className="w-full mt-1 accent-zinc-900 dark:accent-white"
              />
            </label>
            <label className="block">
              Contrast Enhancement ({contrastBoost})
              <input
                type="range"
                min={0}
                max={75}
                value={contrastBoost}
                onChange={(e) => setContrastBoost(Number(e.target.value))}
                className="w-full mt-1 accent-zinc-900 dark:accent-white"
              />
            </label>
            <label className="block">
              Shadow Reduction ({shadowReduction})
              <input
                type="range"
                min={0}
                max={80}
                value={shadowReduction}
                onChange={(e) => setShadowReduction(Number(e.target.value))}
                className="w-full mt-1 accent-zinc-900 dark:accent-white"
              />
            </label>
            <label className="block">
              Noise Reduction ({noiseReduction})
              <input
                type="range"
                min={0}
                max={80}
                value={noiseReduction}
                onChange={(e) => setNoiseReduction(Number(e.target.value))}
                className="w-full mt-1 accent-zinc-900 dark:accent-white"
              />
            </label>
            <label className="block">
              Text Sharpening ({sharpen})
              <input
                type="range"
                min={0}
                max={80}
                value={sharpen}
                onChange={(e) => setSharpen(Number(e.target.value))}
                className="w-full mt-1 accent-zinc-900 dark:accent-white"
              />
            </label>

            <FileDropzone
              accept=".png,.jpg,.jpeg,.webp,image/*"
              capture="environment"
              label="Scan another image"
              hint="Upload or capture next page"
              compact
              onFiles={handleUpload}
            />
          </div>
        </div>
      )}
    </div>
  );
}
