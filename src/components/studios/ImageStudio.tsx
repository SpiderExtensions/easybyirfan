import { useEffect, useRef, useState } from 'react';
import {
  Download,
  FlipHorizontal2,
  FlipVertical2,
  Printer,
  RotateCcw,
  RotateCw,
  Sparkles,
} from 'lucide-react';
import type { ProjectRecord } from '../../types/workspace';
import {
  DEFAULT_IMAGE_EDIT,
  createSamplePortraitDataUrl,
  loadImageFromUrl,
  renderEditedImageToCanvas,
  type ImageEditOptions,
} from '../../utils/imageEngine';
import { formatBytes, triggerBlobDownload, validateFileSelection } from '../../utils/formatters';
import { FileDropzone } from '../FileDropzone';

type ImageMode = 'transform' | 'adjust' | 'export';

interface ImageStudioProps {
  initialMode?: string;
  defaultFormat: 'png' | 'jpeg' | 'webp';
  defaultQuality: number;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
  onRecordProject: (project: Omit<ProjectRecord, 'id' | 'createdAt' | 'updatedAt'>) => void;
}

export function ImageStudio({
  initialMode,
  defaultFormat,
  defaultQuality,
  onNotify,
  onRecordProject,
}: ImageStudioProps) {
  const [mode, setMode] = useState<ImageMode>(
    initialMode === 'adjust' || initialMode === 'export' ? initialMode : 'transform'
  );
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [sourceName, setSourceName] = useState('photo.png');
  const [sourceSize, setSourceSize] = useState(0);
  const [sourceExt, setSourceExt] = useState('PNG');
  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [options, setOptions] = useState<ImageEditOptions>({ ...DEFAULT_IMAGE_EDIT });

  // Resize & Crop
  const [lockAspect, setLockAspect] = useState(true);
  const [resizeW, setResizeW] = useState(0);
  const [resizeH, setResizeH] = useState(0);
  const [cropX, setCropX] = useState(0);
  const [cropY, setCropY] = useState(0);
  const [cropW, setCropW] = useState(100);
  const [cropH, setCropH] = useState(100);

  // Export
  const [exportFormat, setExportFormat] = useState<'png' | 'jpeg' | 'webp'>(defaultFormat);
  const [exportQuality, setExportQuality] = useState(defaultQuality);
  const [estimatedBytes, setEstimatedBytes] = useState<number | null>(null);
  const [compareOriginal, setCompareOriginal] = useState(false);

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (initialMode === 'transform' || initialMode === 'adjust' || initialMode === 'export') {
      setMode(initialMode);
    }
  }, [initialMode]);

  const initImage = async (url: string, name: string, sizeBytes: number, ext: string) => {
    try {
      const loaded = await loadImageFromUrl(url);
      setSourceUrl(url);
      setSourceName(name);
      setSourceSize(sizeBytes);
      setSourceExt(ext.toUpperCase());
      setImgEl(loaded);
      setResizeW(loaded.naturalWidth);
      setResizeH(loaded.naturalHeight);
      setCropX(0);
      setCropY(0);
      setCropW(100);
      setCropH(100);
      setOptions({ ...DEFAULT_IMAGE_EDIT });
    } catch (err) {
      onNotify('error', 'Image load error', (err as Error).message);
    }
  };

  const handleUpload = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const v = validateFileSelection(file, ['png', 'jpg', 'jpeg', 'webp']);
    if (!v.valid) {
      onNotify('error', 'Unsupported image', v.error);
      return;
    }
    const url = URL.createObjectURL(file);
    const ext = file.name.split('.').pop() || 'png';
    await initImage(url, file.name, file.size, ext);
    onNotify('success', 'Image loaded', `${file.name} (${formatBytes(file.size)})`);
  };

  const handleLoadSample = async () => {
    const url = createSamplePortraitDataUrl();
    await initImage(url, 'sample-studio-photo.png', 180_000, 'PNG');
    onNotify('success', 'Sample photo loaded', 'Ready to crop, adjust, resize, or convert.');
  };

  // Render preview whenever options change
  useEffect(() => {
    if (!imgEl || !previewCanvasRef.current) return;
    const activeOpts: ImageEditOptions = compareOriginal
      ? { ...DEFAULT_IMAGE_EDIT }
      : {
          ...options,
          resizeWidth: resizeW > 0 ? resizeW : undefined,
          resizeHeight: resizeH > 0 ? resizeH : undefined,
          crop: {
            x: cropX / 100,
            y: cropY / 100,
            width: Math.max(0.05, cropW / 100),
            height: Math.max(0.05, cropH / 100),
          },
        };
    const canvas = renderEditedImageToCanvas(imgEl, activeOpts, previewCanvasRef.current);

    if (!compareOriginal) {
      canvas.toBlob(
        (blob) => {
          if (blob) setEstimatedBytes(blob.size);
        },
        `image/${exportFormat}`,
        exportQuality / 100
      );
    }
  }, [
    imgEl,
    options,
    resizeW,
    resizeH,
    cropX,
    cropY,
    cropW,
    cropH,
    exportFormat,
    exportQuality,
    compareOriginal,
  ]);

  const handleDownload = () => {
    if (!imgEl) return;
    const canvas = renderEditedImageToCanvas(imgEl, {
      ...options,
      resizeWidth: resizeW > 0 ? resizeW : undefined,
      resizeHeight: resizeH > 0 ? resizeH : undefined,
      crop: {
        x: cropX / 100,
        y: cropY / 100,
        width: Math.max(0.05, cropW / 100),
        height: Math.max(0.05, cropH / 100),
      },
    });
    const outExt = exportFormat === 'jpeg' ? 'jpg' : exportFormat;
    const base = sourceName.replace(/\.[^.]+$/, '');
    const outName = `${base}-edited.${outExt}`;
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        triggerBlobDownload(blob, outName);
        onRecordProject({
          name: outName,
          kind: 'image',
          action: `${sourceExt} to ${outExt.toUpperCase()} (${canvas.width}×${canvas.height})`,
          inputFormat: sourceExt,
          outputFormat: outExt.toUpperCase(),
          sizeBytes: blob.size,
        });
        onNotify('success', 'Image exported', `${outName} (${formatBytes(blob.size)})`);
      },
      `image/${exportFormat}`,
      exportQuality / 100
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4 no-print">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-bold text-zinc-950 dark:text-white">
            Image & Photo Studio
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Crop, resize, compress, tune lighting, add borders or watermarks, and convert JPG/PNG/WEBP locally.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleLoadSample}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Load Sample Photo
          </button>
          {imgEl && (
            <>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                Print
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Export Copy
              </button>
            </>
          )}
        </div>
      </div>

      {!imgEl ? (
        <FileDropzone
          accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
          label="Upload an image to edit or convert"
          hint="Supports PNG, JPG, and WEBP. Originals are never overwritten."
          onFiles={handleUpload}
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Preview Canvas */}
          <div className="xl:col-span-7 space-y-3">
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs no-print">
                <div className="font-mono tabular-nums text-zinc-600 dark:text-zinc-300">
                  Original: {imgEl.naturalWidth}×{imgEl.naturalHeight} px ·{' '}
                  {(imgEl.naturalWidth / 300).toFixed(1)}×{(imgEl.naturalHeight / 300).toFixed(1)} in @300 DPI
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCompareOriginal((v) => !v)}
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-medium ${
                      compareOriginal
                        ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 border-transparent'
                        : 'border-zinc-200 dark:border-zinc-700'
                    }`}
                  >
                    {compareOriginal ? 'Showing Original' : 'Compare Original'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOptions({ ...DEFAULT_IMAGE_EDIT });
                      setResizeW(imgEl.naturalWidth);
                      setResizeH(imgEl.naturalHeight);
                      setCropX(0);
                      setCropY(0);
                      setCropW(100);
                      setCropH(100);
                    }}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 text-[11px]"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    Reset
                  </button>
                </div>
              </div>

              <div className="p-4 bg-zinc-100 dark:bg-zinc-950 flex items-center justify-center min-h-[380px] max-h-[560px] overflow-auto print-area">
                <canvas
                  ref={previewCanvasRef}
                  data-testid="image-preview-canvas"
                  className="max-w-full max-h-[500px] object-contain shadow-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-zinc-500 dark:text-zinc-400 no-print">
              <span>
                Source: {sourceName} ({formatBytes(sourceSize)})
              </span>
              {estimatedBytes !== null && (
                <span className="font-mono tabular-nums">
                  Estimated {exportFormat.toUpperCase()} output: {formatBytes(estimatedBytes)}
                </span>
              )}
            </div>
          </div>

          {/* Controls */}
          <div className="xl:col-span-5 space-y-4 no-print">
            <div role="tablist" className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
              {[
                { id: 'transform', label: 'Crop & Resize' },
                { id: 'adjust', label: 'Adjust & Text' },
                { id: 'export', label: 'Convert & Save' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={mode === t.id}
                  onClick={() => setMode(t.id as ImageMode)}
                  className={`py-2 text-xs font-medium rounded-lg transition-colors ${
                    mode === t.id
                      ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-white shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {mode === 'transform' && (
              <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-4 text-xs">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setOptions((o) => ({ ...o, rotationDeg: (o.rotationDeg + 90) % 360 }))
                    }
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    Rotate 90°
                  </button>
                  <button
                    type="button"
                    onClick={() => setOptions((o) => ({ ...o, flipH: !o.flipH }))}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <FlipHorizontal2 className="w-3.5 h-3.5" />
                    Flip H
                  </button>
                  <button
                    type="button"
                    onClick={() => setOptions((o) => ({ ...o, flipV: !o.flipV }))}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <FlipVertical2 className="w-3.5 h-3.5" />
                    Flip V
                  </button>
                </div>

                <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Resize Dimensions (px)</span>
                    <label className="flex items-center gap-1.5 text-[11px]">
                      <input
                        type="checkbox"
                        checked={lockAspect}
                        onChange={(e) => setLockAspect(e.target.checked)}
                      />
                      Lock aspect
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label>
                      Width (px)
                      <input
                        type="number"
                        min={16}
                        max={8000}
                        value={resizeW}
                        onChange={(e) => {
                          const w = Math.max(1, Number(e.target.value));
                          setResizeW(w);
                          if (lockAspect && imgEl.naturalWidth > 0) {
                            setResizeH(Math.round((w / imgEl.naturalWidth) * imgEl.naturalHeight));
                          }
                        }}
                        className="w-full h-9 px-2.5 mt-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono"
                      />
                    </label>
                    <label>
                      Height (px)
                      <input
                        type="number"
                        min={16}
                        max={8000}
                        value={resizeH}
                        onChange={(e) => {
                          const h = Math.max(1, Number(e.target.value));
                          setResizeH(h);
                          if (lockAspect && imgEl.naturalHeight > 0) {
                            setResizeW(Math.round((h / imgEl.naturalHeight) * imgEl.naturalWidth));
                          }
                        }}
                        className="w-full h-9 px-2.5 mt-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono"
                      />
                    </label>
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-2">
                  <span className="font-semibold block">Crop Region (%)</span>
                  <div className="grid grid-cols-2 gap-2">
                    <label>
                      Left ({cropX}%)
                      <input
                        type="range"
                        min={0}
                        max={80}
                        value={cropX}
                        onChange={(e) => {
                          const nx = Number(e.target.value);
                          setCropX(nx);
                          if (nx + cropW > 100) setCropW(100 - nx);
                        }}
                        className="w-full accent-zinc-900 dark:accent-white"
                      />
                    </label>
                    <label>
                      Top ({cropY}%)
                      <input
                        type="range"
                        min={0}
                        max={80}
                        value={cropY}
                        onChange={(e) => {
                          const ny = Number(e.target.value);
                          setCropY(ny);
                          if (ny + cropH > 100) setCropH(100 - ny);
                        }}
                        className="w-full accent-zinc-900 dark:accent-white"
                      />
                    </label>
                    <label>
                      Width ({cropW}%)
                      <input
                        type="range"
                        min={10}
                        max={100 - cropX}
                        value={cropW}
                        onChange={(e) => setCropW(Number(e.target.value))}
                        className="w-full accent-zinc-900 dark:accent-white"
                      />
                    </label>
                    <label>
                      Height ({cropH}%)
                      <input
                        type="range"
                        min={10}
                        max={100 - cropY}
                        value={cropH}
                        onChange={(e) => setCropH(Number(e.target.value))}
                        className="w-full accent-zinc-900 dark:accent-white"
                      />
                    </label>
                  </div>
                </div>

                <FileDropzone
                  accept=".png,.jpg,.jpeg,.webp,image/*"
                  label="Open another image"
                  hint="Replaces current workspace preview"
                  compact
                  onFiles={handleUpload}
                />
              </div>
            )}

            {mode === 'adjust' && (
              <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3 text-xs">
                {[
                  { key: 'brightness', label: 'Brightness', min: -80, max: 80 },
                  { key: 'contrast', label: 'Contrast', min: -80, max: 80 },
                  { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
                  { key: 'exposure', label: 'Exposure', min: -80, max: 80 },
                  { key: 'sharpness', label: 'Sharpness', min: 0, max: 100 },
                  { key: 'blur', label: 'Blur (px)', min: 0, max: 16 },
                ].map((ctrl) => (
                  <label key={ctrl.key} className="block">
                    <div className="flex justify-between mb-1">
                      <span>{ctrl.label}</span>
                      <span className="font-mono tabular-nums">
                        {options[ctrl.key as keyof ImageEditOptions] as number}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={ctrl.min}
                      max={ctrl.max}
                      value={options[ctrl.key as keyof ImageEditOptions] as number}
                      onChange={(e) =>
                        setOptions((o) => ({ ...o, [ctrl.key]: Number(e.target.value) }))
                      }
                      className="w-full accent-zinc-900 dark:accent-white"
                    />
                  </label>
                ))}

                <label className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    checked={options.grayscale}
                    onChange={(e) => setOptions((o) => ({ ...o, grayscale: e.target.checked }))}
                  />
                  Grayscale Mode
                </label>

                <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 grid grid-cols-2 gap-2">
                  <label>
                    Border Width ({options.borderWidth}px)
                    <input
                      type="range"
                      min={0}
                      max={40}
                      value={options.borderWidth}
                      onChange={(e) =>
                        setOptions((o) => ({ ...o, borderWidth: Number(e.target.value) }))
                      }
                      className="w-full mt-1 accent-zinc-900 dark:accent-white"
                    />
                  </label>
                  <label>
                    Border / BG Color
                    <div className="flex gap-1.5 mt-1">
                      <input
                        type="color"
                        value={options.borderColor}
                        onChange={(e) => setOptions((o) => ({ ...o, borderColor: e.target.value }))}
                        aria-label="Border color"
                        className="h-8 w-full rounded"
                      />
                      <input
                        type="color"
                        value={options.backgroundColor}
                        onChange={(e) =>
                          setOptions((o) => ({ ...o, backgroundColor: e.target.value }))
                        }
                        aria-label="Background color"
                        className="h-8 w-full rounded"
                      />
                    </div>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                  <input
                    type="text"
                    value={options.overlayText}
                    onChange={(e) => setOptions((o) => ({ ...o, overlayText: e.target.value }))}
                    placeholder="Caption text..."
                    aria-label="Caption overlay text"
                    className="h-9 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  />
                  <input
                    type="text"
                    value={options.watermarkText}
                    onChange={(e) => setOptions((o) => ({ ...o, watermarkText: e.target.value }))}
                    placeholder="Watermark text..."
                    aria-label="Watermark text"
                    className="h-9 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  />
                </div>
              </div>
            )}

            {mode === 'export' && (
              <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-4 text-xs">
                <label className="block font-medium">
                  Output Format
                  <select
                    value={exportFormat}
                    onChange={(e) => setExportFormat(e.target.value as 'png' | 'jpeg' | 'webp')}
                    className="w-full h-9 px-2.5 mt-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  >
                    <option value="png">PNG (Lossless)</option>
                    <option value="jpeg">JPG / JPEG (Compressed Photo)</option>
                    <option value="webp">WEBP (Modern Web Compact)</option>
                  </select>
                </label>

                {exportFormat !== 'png' && (
                  <label className="block">
                    <div className="flex justify-between mb-1">
                      <span>Compression Quality</span>
                      <span className="font-mono tabular-nums">{exportQuality}%</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={100}
                      value={exportQuality}
                      onChange={(e) => setExportQuality(Number(e.target.value))}
                      className="w-full accent-zinc-900 dark:accent-white"
                    />
                  </label>
                )}

                <button
                  type="button"
                  onClick={handleDownload}
                  className="w-full py-2.5 text-xs font-medium rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                >
                  Convert & Download {exportFormat.toUpperCase()}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
