import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckSquare, Download, Printer, Sparkles } from 'lucide-react';
import { jsPDF } from 'jspdf';
import type { ProjectRecord } from '../../types/workspace';
import {
  PASSPORT_PRESETS,
  PRINT_SHEET_PRESETS,
  calculatePrintSheetLayout,
  convertToPixels,
  createSamplePortraitDataUrl,
  loadImageFromUrl,
  type DimensionUnit,
} from '../../utils/imageEngine';
import { formatBytes, triggerBlobDownload, validateFileSelection } from '../../utils/formatters';
import { FileDropzone } from '../FileDropzone';

interface PassportStudioProps {
  defaultDpi: 150 | 300 | 600;
  onNotify: (type: 'success' | 'error' | 'info' | 'warning', title: string, message?: string) => void;
  onRecordProject: (project: Omit<ProjectRecord, 'id' | 'createdAt' | 'updatedAt'>) => void;
}

export function PassportStudio({ defaultDpi, onNotify, onRecordProject }: PassportStudioProps) {
  const [presetId, setPresetId] = useState('bd-passport');
  const [widthVal, setWidthVal] = useState(35);
  const [heightVal, setHeightVal] = useState(45);
  const [unit, setUnit] = useState<DimensionUnit>('mm');
  const [dpi, setDpi] = useState<150 | 300 | 600>(defaultDpi);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [showGuides, setShowGuides] = useState(true);

  // Framing controls
  const [zoomScale, setZoomScale] = useState(1.0);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);

  // Sheet settings
  const [sheetPresetId, setSheetPresetId] = useState<'a4' | '4r' | 'letter'>('a4');
  const [copiesCount, setCopiesCount] = useState(8);
  const [userCheckedCompliance, setUserCheckedCompliance] = useState(false);

  const [imgEl, setImgEl] = useState<HTMLImageElement | null>(null);
  const [sourceName, setSourceName] = useState('portrait.png');

  const singleCanvasRef = useRef<HTMLCanvasElement>(null);
  const sheetCanvasRef = useRef<HTMLCanvasElement>(null);

  const activePreset = useMemo(
    () => PASSPORT_PRESETS.find((p) => p.id === presetId) ?? PASSPORT_PRESETS[0],
    [presetId]
  );

  const selectPreset = (id: string) => {
    setPresetId(id);
    const p = PASSPORT_PRESETS.find((x) => x.id === id);
    if (p && id !== 'custom') {
      setWidthVal(p.width);
      setHeightVal(p.height);
      setUnit(p.unit);
    }
  };

  const singlePx = useMemo(
    () => ({
      w: convertToPixels(widthVal, unit, dpi),
      h: convertToPixels(heightVal, unit, dpi),
    }),
    [widthVal, heightVal, unit, dpi]
  );

  const sheetSpec = useMemo(
    () => PRINT_SHEET_PRESETS.find((s) => s.id === sheetPresetId) ?? PRINT_SHEET_PRESETS[0],
    [sheetPresetId]
  );

  const sheetPlan = useMemo(
    () =>
      calculatePrintSheetLayout({
        photoWidth: widthVal,
        photoHeight: heightVal,
        unit,
        sheetWidthMm: sheetSpec.widthMm,
        sheetHeightMm: sheetSpec.heightMm,
        dpi,
      }),
    [widthVal, heightVal, unit, sheetSpec, dpi]
  );

  useEffect(() => {
    if (copiesCount > sheetPlan.maxCapacity) {
      setCopiesCount(sheetPlan.maxCapacity);
    }
  }, [sheetPlan.maxCapacity, copiesCount]);

  const handleUpload = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const v = validateFileSelection(file, ['png', 'jpg', 'jpeg', 'webp']);
    if (!v.valid) {
      onNotify('error', 'Unsupported photo', v.error);
      return;
    }
    const url = URL.createObjectURL(file);
    try {
      const loaded = await loadImageFromUrl(url);
      setImgEl(loaded);
      setSourceName(file.name);
      onNotify('success', 'Portrait loaded', `${file.name} ready for framing.`);
    } catch (err) {
      onNotify('error', 'Failed to load image', (err as Error).message);
    }
  };

  const handleLoadSample = async () => {
    const url = createSamplePortraitDataUrl();
    const loaded = await loadImageFromUrl(url);
    setImgEl(loaded);
    setSourceName('sample-portrait.png');
    onNotify('success', 'Sample portrait loaded', 'Adjust framing, background, and A4 sheet copies.');
  };

  // Render Single Photo + Print Sheet
  useEffect(() => {
    if (!imgEl || !singleCanvasRef.current || !sheetCanvasRef.current) return;

    const singleCanvas = singleCanvasRef.current;
    singleCanvas.width = Math.max(80, singlePx.w);
    singleCanvas.height = Math.max(80, singlePx.h);
    const sCtx = singleCanvas.getContext('2d')!;
    sCtx.fillStyle = bgColor;
    sCtx.fillRect(0, 0, singleCanvas.width, singleCanvas.height);

    const coverScale =
      Math.max(singleCanvas.width / imgEl.naturalWidth, singleCanvas.height / imgEl.naturalHeight) *
      zoomScale;
    const drawW = imgEl.naturalWidth * coverScale;
    const drawH = imgEl.naturalHeight * coverScale;
    const dx = (singleCanvas.width - drawW) / 2 + (offsetX / 100) * singleCanvas.width;
    const dy = (singleCanvas.height - drawH) / 2 + (offsetY / 100) * singleCanvas.height;
    sCtx.drawImage(imgEl, dx, dy, drawW, drawH);

    // Draw clean sheet canvas (without face guide lines!)
    const sheetCanvas = sheetCanvasRef.current;
    sheetCanvas.width = sheetPlan.sheetWidthPx;
    sheetCanvas.height = sheetPlan.sheetHeightPx;
    const shCtx = sheetCanvas.getContext('2d')!;
    shCtx.fillStyle = '#ffffff';
    shCtx.fillRect(0, 0, sheetCanvas.width, sheetCanvas.height);

    const actualCopies = Math.min(copiesCount, sheetPlan.maxCapacity);
    for (let i = 0; i < actualCopies; i++) {
      const col = i % sheetPlan.cols;
      const row = Math.floor(i / sheetPlan.cols);
      const px = sheetPlan.marginPx + col * (sheetPlan.photoWidthPx + sheetPlan.gapPx);
      const py = sheetPlan.marginPx + row * (sheetPlan.photoHeightPx + sheetPlan.gapPx);
      shCtx.drawImage(singleCanvas, px, py, sheetPlan.photoWidthPx, sheetPlan.photoHeightPx);
      shCtx.strokeStyle = '#d4d4d8';
      shCtx.lineWidth = Math.max(1, dpi / 150);
      shCtx.strokeRect(px, py, sheetPlan.photoWidthPx, sheetPlan.photoHeightPx);
    }
  }, [imgEl, singlePx, bgColor, zoomScale, offsetX, offsetY, sheetPlan, copiesCount, dpi]);

  const exportSinglePhoto = (format: 'png' | 'jpeg') => {
    if (!singleCanvasRef.current) return;
    singleCanvasRef.current.toBlob(
      (blob) => {
        if (!blob) return;
        const outName = `${presetId}-${widthVal}x${heightVal}${unit}.${format === 'jpeg' ? 'jpg' : 'png'}`;
        triggerBlobDownload(blob, outName);
        onRecordProject({
          name: outName,
          kind: 'passport',
          action: `${activePreset.name} Single Photo`,
          inputFormat: 'IMAGE',
          outputFormat: format.toUpperCase(),
          sizeBytes: blob.size,
        });
        onNotify('success', 'Passport photo saved', `${outName} (${formatBytes(blob.size)})`);
      },
      `image/${format}`,
      0.95
    );
  };

  const exportSheetPdf = () => {
    if (!sheetCanvasRef.current) return;
    const dataUrl = sheetCanvasRef.current.toDataURL('image/jpeg', 0.95);
    const pdf = new jsPDF({
      orientation: sheetSpec.widthMm > sheetSpec.heightMm ? 'landscape' : 'portrait',
      unit: 'mm',
      format: [sheetSpec.widthMm, sheetSpec.heightMm],
    });
    pdf.addImage(dataUrl, 'JPEG', 0, 0, sheetSpec.widthMm, sheetSpec.heightMm);
    const bytes = new Uint8Array(pdf.output('arraybuffer'));
    const outName = `${presetId}-${sheetSpec.id}-sheet.pdf`;
    triggerBlobDownload(new Blob([bytes.slice()], { type: 'application/pdf' }), outName);
    onRecordProject({
      name: outName,
      kind: 'passport',
      action: `${copiesCount} copies on ${sheetSpec.id.toUpperCase()}`,
      inputFormat: 'IMAGE',
      outputFormat: 'PDF',
      sizeBytes: bytes.byteLength,
    });
    onNotify('success', 'Print sheet PDF exported', `${copiesCount} copies ready on ${sheetSpec.name}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-4 no-print">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-bold text-zinc-950 dark:text-white">
            Passport & ID Photo Studio
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Create Bangladesh Passport, NID, Visa, Student ID, and custom-sized print sheets locally.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleLoadSample}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Load Sample Portrait
          </button>
          {imgEl && (
            <button
              type="button"
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              Print Sheet
            </button>
          )}
        </div>
      </div>

      {/* Preset Selector */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 no-print">
        {PASSPORT_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => selectPreset(p.id)}
            className={`p-3 rounded-xl border text-left transition-colors ${
              presetId === p.id
                ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-zinc-400'
            }`}
          >
            <div className="text-xs font-semibold truncate">{p.name}</div>
            <div
              className={`text-[11px] font-mono tabular-nums mt-0.5 ${
                presetId === p.id ? 'text-zinc-300 dark:text-zinc-600' : 'text-zinc-500'
              }`}
            >
              {p.width} × {p.height} {p.unit}
            </div>
          </button>
        ))}
      </div>

      {!imgEl ? (
        <FileDropzone
          accept=".png,.jpg,.jpeg,.webp,image/*"
          label="Upload a portrait photo for ID & Passport sizing"
          hint={activePreset.notes}
          onFiles={handleUpload}
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Previews */}
          <div className="xl:col-span-7 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Single Photo Preview with Face Guides */}
              <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3 no-print">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold">Single Photo Preview</span>
                  <span className="font-mono tabular-nums text-zinc-500">
                    {singlePx.w}×{singlePx.h} px
                  </span>
                </div>
                <div className="relative flex items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4 rounded-lg min-h-[260px]">
                  <div className="relative inline-block">
                    <canvas
                      ref={singleCanvasRef}
                      data-testid="passport-single-canvas"
                      className="max-h-56 w-auto shadow-md border border-zinc-300 dark:border-zinc-700"
                    />
                    {showGuides && (
                      <svg
                        viewBox="0 0 100 120"
                        className="absolute inset-0 w-full h-full pointer-events-none"
                        aria-hidden="true"
                      >
                        <ellipse
                          cx="50"
                          cy="52"
                          rx="27"
                          ry="34"
                          fill="none"
                          stroke="rgba(16,185,129,0.75)"
                          strokeWidth="1.2"
                          strokeDasharray="3 2"
                        />
                        <line
                          x1="15"
                          y1="48"
                          x2="85"
                          y2="48"
                          stroke="rgba(16,185,129,0.55)"
                          strokeWidth="0.8"
                          strokeDasharray="2 2"
                        />
                      </svg>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <label className="flex items-center gap-1.5 whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={showGuides}
                      onChange={(e) => setShowGuides(e.target.checked)}
                    />
                    Face guide
                  </label>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => exportSinglePhoto('jpeg')}
                      className="px-2.5 py-1.5 text-[11px] font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap shrink-0"
                    >
                      Save JPG
                    </button>
                    <button
                      type="button"
                      onClick={() => exportSinglePhoto('png')}
                      className="px-2.5 py-1.5 text-[11px] font-medium rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 whitespace-nowrap shrink-0"
                    >
                      Save PNG
                    </button>
                  </div>
                </div>
              </div>

              {/* Multi-copy Print Sheet Preview */}
              <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3 print-area">
                <div className="flex items-center justify-between text-xs no-print">
                  <span className="font-semibold">Print Sheet Preview</span>
                  <span className="font-mono tabular-nums text-zinc-500">
                    {sheetPlan.cols}×{sheetPlan.rows} grid ({copiesCount} copies)
                  </span>
                </div>
                <div className="flex items-center justify-center bg-zinc-100 dark:bg-zinc-950 p-4 rounded-lg min-h-[260px]">
                  <canvas
                    ref={sheetCanvasRef}
                    data-testid="passport-sheet-canvas"
                    className="max-h-60 w-auto shadow-md bg-white"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 no-print">
                  <span className="text-[11px] text-zinc-500">{sheetSpec.name}</span>
                  <button
                    type="button"
                    onClick={exportSheetPdf}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Export Sheet PDF
                  </button>
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 text-xs space-y-2 no-print">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={userCheckedCompliance}
                  onChange={(e) => setUserCheckedCompliance(e.target.checked)}
                  className="mt-0.5"
                />
                <span className="text-zinc-600 dark:text-zinc-300 leading-relaxed">
                  I have verified the official authority&apos;s background color, head height, expression, and recent-photo rules for <strong>{activePreset.name}</strong>. Easy Enterprise formats dimensions accurately but does not certify official government compliance automatically.
                </span>
              </label>
              {userCheckedCompliance && (
                <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                  <CheckSquare className="w-3.5 h-3.5" aria-hidden="true" />
                  Compliance checklist reviewed by you for {sourceName}.
                </div>
              )}
            </div>
          </div>

          {/* Controls Panel */}
          <div className="xl:col-span-5 space-y-4 no-print">
            <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-4 text-xs">
              <h2 className="text-sm font-display font-semibold">Size, Unit & DPI</h2>
              <div className="grid grid-cols-3 gap-2">
                <label>
                  Width
                  <input
                    type="number"
                    min={10}
                    max={4000}
                    value={widthVal}
                    onChange={(e) => {
                      setPresetId('custom');
                      setWidthVal(Math.max(1, Number(e.target.value)));
                    }}
                    className="w-full h-9 px-2.5 mt-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono"
                  />
                </label>
                <label>
                  Height
                  <input
                    type="number"
                    min={10}
                    max={4000}
                    value={heightVal}
                    onChange={(e) => {
                      setPresetId('custom');
                      setHeightVal(Math.max(1, Number(e.target.value)));
                    }}
                    className="w-full h-9 px-2.5 mt-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono"
                  />
                </label>
                <label>
                  Unit
                  <select
                    value={unit}
                    onChange={(e) => {
                      setPresetId('custom');
                      setUnit(e.target.value as DimensionUnit);
                    }}
                    className="w-full h-9 px-2 mt-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  >
                    <option value="mm">mm</option>
                    <option value="cm">cm</option>
                    <option value="in">inches</option>
                    <option value="px">pixels</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label>
                  Print DPI
                  <select
                    value={dpi}
                    onChange={(e) => setDpi(Number(e.target.value) as 150 | 300 | 600)}
                    className="w-full h-9 px-2.5 mt-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  >
                    <option value={150}>150 DPI</option>
                    <option value={300}>300 DPI (Recommended)</option>
                    <option value={600}>600 DPI</option>
                  </select>
                </label>

                <div>
                  <span className="block mb-1">Background Fill</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setBgColor('#ffffff')}
                      className={`px-2.5 h-9 rounded-lg border text-[11px] ${
                        bgColor === '#ffffff' ? 'border-zinc-950 dark:border-white font-semibold' : 'border-zinc-200 dark:border-zinc-700'
                      }`}
                    >
                      White
                    </button>
                    <button
                      type="button"
                      onClick={() => setBgColor('#dbeafe')}
                      className={`px-2.5 h-9 rounded-lg border text-[11px] ${
                        bgColor === '#dbeafe' ? 'border-zinc-950 dark:border-white font-semibold' : 'border-zinc-200 dark:border-zinc-700'
                      }`}
                    >
                      Light Blue
                    </button>
                    <input
                      type="color"
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      aria-label="Custom background color"
                      className="h-9 w-10 rounded"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3 text-xs">
              <h2 className="text-sm font-display font-semibold">Face Framing & Print Sheet</h2>
              <label className="block">
                Zoom ({Math.round(zoomScale * 100)}%)
                <input
                  type="range"
                  min={0.6}
                  max={2.2}
                  step={0.05}
                  value={zoomScale}
                  onChange={(e) => setZoomScale(Number(e.target.value))}
                  className="w-full mt-1 accent-zinc-900 dark:accent-white"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label>
                  Horizontal ({offsetX}%)
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    value={offsetX}
                    onChange={(e) => setOffsetX(Number(e.target.value))}
                    className="w-full mt-1 accent-zinc-900 dark:accent-white"
                  />
                </label>
                <label>
                  Vertical ({offsetY}%)
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    value={offsetY}
                    onChange={(e) => setOffsetY(Number(e.target.value))}
                    className="w-full mt-1 accent-zinc-900 dark:accent-white"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <label>
                  Sheet Paper
                  <select
                    value={sheetPresetId}
                    onChange={(e) => setSheetPresetId(e.target.value as 'a4' | '4r' | 'letter')}
                    className="w-full h-9 px-2 mt-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                  >
                    {PRINT_SHEET_PRESETS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Copies (Max {sheetPlan.maxCapacity})
                  <input
                    type="number"
                    min={1}
                    max={sheetPlan.maxCapacity}
                    value={copiesCount}
                    onChange={(e) =>
                      setCopiesCount(
                        Math.max(1, Math.min(sheetPlan.maxCapacity, Number(e.target.value)))
                      )
                    }
                    className="w-full h-9 px-2.5 mt-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 font-mono"
                  />
                </label>
              </div>

              <FileDropzone
                accept=".png,.jpg,.jpeg,.webp,image/*"
                label="Upload a different portrait"
                hint="Switch source photo"
                compact
                onFiles={handleUpload}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
