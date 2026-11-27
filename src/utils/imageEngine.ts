export type DimensionUnit = 'mm' | 'cm' | 'in' | 'px';

export interface PassportPreset {
  id: string;
  name: string;
  width: number;
  height: number;
  unit: DimensionUnit;
  notes: string;
}

export const PASSPORT_PRESETS: PassportPreset[] = [
  {
    id: 'bd-passport',
    name: 'Bangladesh Passport',
    width: 35,
    height: 45,
    unit: 'mm',
    notes: 'Standard 35 × 45 mm (45 × 35 mm H×W) portrait e-Passport photo format.',
  },
  {
    id: 'bd-nid',
    name: 'Bangladesh NID',
    width: 40,
    height: 50,
    unit: 'mm',
    notes: '40 × 50 mm vertical portrait format commonly used for NID applications.',
  },
  {
    id: 'visa-square',
    name: 'Visa Photo (2 × 2 in)',
    width: 51,
    height: 51,
    unit: 'mm',
    notes: '51 × 51 mm (2 × 2 inch) square format used for US and international visas.',
  },
  {
    id: 'student-id',
    name: 'Student ID Photo',
    width: 35,
    height: 45,
    unit: 'mm',
    notes: '35 × 45 mm vertical ID photo suitable for academic cards and admit forms.',
  },
  {
    id: 'job-application',
    name: 'Job Application (300 × 300 px)',
    width: 300,
    height: 300,
    unit: 'px',
    notes: '300 × 300 px digital portrait required by online recruitment portals.',
  },
  {
    id: 'custom',
    name: 'Custom Photo Size',
    width: 35,
    height: 45,
    unit: 'mm',
    notes: 'Specify custom width, height, and unit in mm, cm, inches, or pixels.',
  },
];

export interface PrintSheetPreset {
  id: 'a4' | '4r' | 'letter';
  name: string;
  widthMm: number;
  heightMm: number;
}

export const PRINT_SHEET_PRESETS: PrintSheetPreset[] = [
  { id: 'a4', name: 'A4 Sheet (210 × 297 mm)', widthMm: 210, heightMm: 297 },
  { id: '4r', name: '4R Photo Paper (102 × 152 mm)', widthMm: 102, heightMm: 152 },
  { id: 'letter', name: 'US Letter (215.9 × 279.4 mm)', widthMm: 215.9, heightMm: 279.4 },
];

export function convertToPixels(value: number, unit: DimensionUnit, dpi: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const safeDpi = Math.max(72, dpi);
  switch (unit) {
    case 'px':
      return Math.round(value);
    case 'in':
      return Math.round(value * safeDpi);
    case 'mm':
      return Math.round((value / 25.4) * safeDpi);
    case 'cm':
      return Math.round((value / 2.54) * safeDpi);
  }
}

export function convertToMm(value: number, unit: DimensionUnit, dpi: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const safeDpi = Math.max(72, dpi);
  switch (unit) {
    case 'mm':
      return value;
    case 'cm':
      return value * 10;
    case 'in':
      return value * 25.4;
    case 'px':
      return (value / safeDpi) * 25.4;
  }
}

export interface SheetLayoutPlan {
  cols: number;
  rows: number;
  maxCapacity: number;
  photoWidthPx: number;
  photoHeightPx: number;
  sheetWidthPx: number;
  sheetHeightPx: number;
  marginPx: number;
  gapPx: number;
}

export function calculatePrintSheetLayout(params: {
  photoWidth: number;
  photoHeight: number;
  unit: DimensionUnit;
  sheetWidthMm: number;
  sheetHeightMm: number;
  dpi: number;
  marginMm?: number;
  gapMm?: number;
}): SheetLayoutPlan {
  const marginMm = params.marginMm ?? 8;
  const gapMm = params.gapMm ?? 4;
  const photoWmm = convertToMm(params.photoWidth, params.unit, params.dpi);
  const photoHmm = convertToMm(params.photoHeight, params.unit, params.dpi);

  const usableW = Math.max(10, params.sheetWidthMm - marginMm * 2);
  const usableH = Math.max(10, params.sheetHeightMm - marginMm * 2);

  const cols = Math.max(1, Math.floor((usableW + gapMm) / (photoWmm + gapMm)));
  const rows = Math.max(1, Math.floor((usableH + gapMm) / (photoHmm + gapMm)));

  return {
    cols,
    rows,
    maxCapacity: cols * rows,
    photoWidthPx: convertToPixels(photoWmm, 'mm', params.dpi),
    photoHeightPx: convertToPixels(photoHmm, 'mm', params.dpi),
    sheetWidthPx: convertToPixels(params.sheetWidthMm, 'mm', params.dpi),
    sheetHeightPx: convertToPixels(params.sheetHeightMm, 'mm', params.dpi),
    marginPx: convertToPixels(marginMm, 'mm', params.dpi),
    gapPx: convertToPixels(gapMm, 'mm', params.dpi),
  };
}

export interface ImageEditOptions {
  brightness: number; // -100 to 100
  contrast: number; // -100 to 100
  saturation: number; // -100 to 100
  exposure: number; // -100 to 100
  sharpness: number; // 0 to 100
  blur: number; // 0 to 20
  grayscale: boolean;
  rotationDeg: number; // 0, 90, 180, 270
  flipH: boolean;
  flipV: boolean;
  resizeWidth?: number;
  resizeHeight?: number;
  crop?: { x: number; y: number; width: number; height: number }; // normalized 0..1
  borderWidth: number;
  borderColor: string;
  backgroundColor: string;
  overlayText: string;
  overlayTextColor: string;
  watermarkText: string;
}

export const DEFAULT_IMAGE_EDIT: ImageEditOptions = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  exposure: 0,
  sharpness: 0,
  blur: 0,
  grayscale: false,
  rotationDeg: 0,
  flipH: false,
  flipV: false,
  borderWidth: 0,
  borderColor: '#ffffff',
  backgroundColor: '#ffffff',
  overlayText: '',
  overlayTextColor: '#ffffff',
  watermarkText: '',
};

export function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image file.'));
    img.src = url;
  });
}

export function applySharpnessConvolution(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  amount: number
): void {
  if (amount <= 0) return;
  const strength = Math.min(1, amount / 100) * 0.8;
  const src = ctx.getImageData(0, 0, width, height);
  const dst = ctx.createImageData(width, height);
  const s = src.data;
  const d = dst.data;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        d[idx] = s[idx];
        d[idx + 1] = s[idx + 1];
        d[idx + 2] = s[idx + 2];
        d[idx + 3] = s[idx + 3];
        continue;
      }
      for (let c = 0; c < 3; c++) {
        const center = s[idx + c];
        const neighbors =
          s[((y - 1) * width + x) * 4 + c] +
          s[((y + 1) * width + x) * 4 + c] +
          s[(y * width + (x - 1)) * 4 + c] +
          s[(y * width + (x + 1)) * 4 + c];
        const sharpened = center + strength * (4 * center - neighbors);
        d[idx + c] = Math.max(0, Math.min(255, sharpened));
      }
      d[idx + 3] = s[idx + 3];
    }
  }
  ctx.putImageData(dst, 0, 0);
}

export function renderEditedImageToCanvas(
  img: HTMLImageElement,
  options: ImageEditOptions,
  targetCanvas?: HTMLCanvasElement
): HTMLCanvasElement {
  const canvas = targetCanvas || document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  const crop = options.crop ?? { x: 0, y: 0, width: 1, height: 1 };
  const sx = Math.max(0, Math.round(crop.x * img.naturalWidth));
  const sy = Math.max(0, Math.round(crop.y * img.naturalHeight));
  const sw = Math.max(1, Math.round(crop.width * img.naturalWidth));
  const sh = Math.max(1, Math.round(crop.height * img.naturalHeight));

  const rotated = options.rotationDeg % 180 !== 0;
  let outW = options.resizeWidth && options.resizeWidth > 0 ? options.resizeWidth : rotated ? sh : sw;
  let outH = options.resizeHeight && options.resizeHeight > 0 ? options.resizeHeight : rotated ? sw : sh;

  const border = Math.max(0, Math.round(options.borderWidth));
  canvas.width = outW + border * 2;
  canvas.height = outH + border * 2;

  ctx.save();
  ctx.fillStyle = border > 0 ? options.borderColor : options.backgroundColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Inner clipping box for image
  ctx.beginPath();
  ctx.rect(border, border, outW, outH);
  ctx.clip();

  ctx.fillStyle = options.backgroundColor;
  ctx.fillRect(border, border, outW, outH);

  const brightPct = Math.max(10, 100 + options.brightness + options.exposure * 0.6);
  const contrastPct = Math.max(10, 100 + options.contrast);
  const satPct = Math.max(0, 100 + options.saturation);
  const grayPct = options.grayscale ? 100 : 0;
  const blurPx = Math.max(0, options.blur);
  ctx.filter = `brightness(${brightPct}%) contrast(${contrastPct}%) saturate(${satPct}%) grayscale(${grayPct}%) blur(${blurPx}px)`;

  ctx.translate(border + outW / 2, border + outH / 2);
  ctx.rotate((options.rotationDeg * Math.PI) / 180);
  ctx.scale(options.flipH ? -1 : 1, options.flipV ? -1 : 1);

  const drawW = rotated ? outH : outW;
  const drawH = rotated ? outW : outH;
  ctx.drawImage(img, sx, sy, sw, sh, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  if (options.sharpness > 0 && canvas.width * canvas.height <= 4_000_000) {
    applySharpnessConvolution(ctx, canvas.width, canvas.height, options.sharpness);
  }

  if (options.overlayText.trim()) {
    ctx.save();
    const fontSize = Math.max(18, Math.round(canvas.width * 0.045));
    ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = options.overlayTextColor;
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 6;
    ctx.fillText(options.overlayText.trim(), canvas.width / 2, canvas.height - border - fontSize * 0.8);
    ctx.restore();
  }

  if (options.watermarkText.trim()) {
    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(-Math.PI / 6);
    const fontSize = Math.max(22, Math.round(canvas.width * 0.06));
    ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    ctx.textAlign = 'center';
    ctx.fillText(options.watermarkText.trim(), 0, 0);
    ctx.strokeText(options.watermarkText.trim(), 0, 0);
    ctx.restore();
  }

  return canvas;
}

export type ScanFilterMode = 'original' | 'grayscale' | 'bw' | 'enhanced';

export function applyScanEnhancement(
  canvas: HTMLCanvasElement,
  mode: ScanFilterMode,
  options: { contrastBoost: number; shadowReduction: number; noiseReduction: number; sharpen: number }
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width, height } = canvas;
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  // Optional 3x3 simple noise reduction pass
  if (options.noiseReduction > 0) {
    const copy = new Uint8ClampedArray(data);
    const mix = Math.min(0.65, options.noiseReduction / 120);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = (y * width + x) * 4;
        for (let c = 0; c < 3; c++) {
          const avg =
            (copy[((y - 1) * width + x) * 4 + c] +
              copy[((y + 1) * width + x) * 4 + c] +
              copy[(y * width + x - 1) * 4 + c] +
              copy[(y * width + x + 1) * 4 + c] +
              copy[idx + c]) /
            5;
          data[idx + c] = Math.round(copy[idx + c] * (1 - mix) + avg * mix);
        }
      }
    }
  }

  const contrastFactor = 1 + options.contrastBoost / 50;
  const shadowLift = options.shadowReduction * 0.55;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    if (shadowLift > 0) {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (lum < 150) {
        const lift = ((150 - lum) / 150) * shadowLift;
        r = Math.min(255, r + lift);
        g = Math.min(255, g + lift);
        b = Math.min(255, b + lift);
      }
    }

    if (mode === 'grayscale') {
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      const c = Math.max(0, Math.min(255, (gray - 128) * contrastFactor + 128));
      data[i] = data[i + 1] = data[i + 2] = c;
    } else if (mode === 'bw') {
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      const adjusted = (gray - 128) * contrastFactor + 128;
      const val = adjusted > 138 ? 255 : adjusted < 95 ? 18 : adjusted;
      data[i] = data[i + 1] = data[i + 2] = val;
    } else if (mode === 'enhanced') {
      data[i] = Math.max(0, Math.min(255, (r - 128) * contrastFactor + 134));
      data[i + 1] = Math.max(0, Math.min(255, (g - 128) * contrastFactor + 134));
      data[i + 2] = Math.max(0, Math.min(255, (b - 128) * contrastFactor + 134));
    }
  }

  ctx.putImageData(imgData, 0, 0);
  if (options.sharpen > 0 && width * height <= 3_500_000) {
    applySharpnessConvolution(ctx, width, height, options.sharpen);
  }
}

export function createSamplePortraitDataUrl(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 750;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 750);
  grad.addColorStop(0, '#e4e7ec');
  grad.addColorStop(1, '#cbd2d9');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 600, 750);

  // Subtle studio portrait silhouette for immediate testing
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.ellipse(300, 710, 210, 190, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#d1a384';
  ctx.fillRect(262, 430, 76, 95);
  ctx.beginPath();
  ctx.ellipse(300, 315, 112, 145, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.ellipse(300, 225, 116, 75, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.arc(258, 305, 9, 0, Math.PI * 2);
  ctx.arc(342, 305, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#7c5340';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(300, 365, 28, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  return canvas.toDataURL('image/png');
}

export function createSampleDocumentScanDataUrl(): string {
  const canvas = document.createElement('canvas');
  canvas.width = 800;
  canvas.height = 1040;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#d4d4d8';
  ctx.fillRect(0, 0, 800, 1040);

  // Paper with slight shadow gradient
  const grad = ctx.createLinearGradient(60, 60, 740, 980);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, '#e4e4e7');
  ctx.fillStyle = grad;
  ctx.fillRect(70, 70, 660, 900);

  ctx.fillStyle = '#18181b';
  ctx.font = '700 32px sans-serif';
  ctx.fillText('EASY ENTERPRISE', 120, 150);
  ctx.font = '500 18px sans-serif';
  ctx.fillStyle = '#52525b';
  ctx.fillText('Document Scan & OCR Verification Sample', 120, 190);

  ctx.strokeStyle = '#d4d4d8';
  ctx.beginPath();
  ctx.moveTo(120, 215);
  ctx.lineTo(680, 215);
  ctx.stroke();

  ctx.fillStyle = '#27272a';
  ctx.font = '400 19px sans-serif';
  const lines = [
    'Invoice Reference: EE-2026-0419',
    'Issued Date: November 26, 2026',
    'Client Workspace: Local Browser Session',
    '',
    '1. All documents are processed directly inside your browser.',
    '2. OCR supports crisp English text extraction and downloadable TXT.',
    '3. Contrast enhancement and shadow reduction sharpen scanned pages.',
    '4. Export cleanly to multi-page PDF or high-resolution PNG.',
  ];
  lines.forEach((line, i) => {
    ctx.fillText(line, 120, 270 + i * 38);
  });
  return canvas.toDataURL('image/png');
}
