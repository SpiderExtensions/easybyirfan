export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value < 10 && idx > 0 ? value.toFixed(1) : Math.round(value)} ${units[idx]}`;
}

export function formatRelativeTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  const diffMs = Date.now() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function parsePageRanges(input: string, maxPages: number): number[] {
  if (maxPages <= 0) return [];
  const trimmed = input.trim();
  if (!trimmed) {
    return Array.from({ length: maxPages }, (_, i) => i + 1);
  }
  const result = new Set<number>();
  const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-').map((s) => s.trim());
      const start = Number.parseInt(startStr, 10);
      const end = Number.parseInt(endStr, 10);
      if (Number.isNaN(start) || Number.isNaN(end)) {
        throw new Error(`Invalid page range "${part}". Use numbers like 1-3, 5.`);
      }
      const low = Math.max(1, Math.min(start, end));
      const high = Math.min(maxPages, Math.max(start, end));
      if (low > maxPages || high < 1) {
        throw new Error(`Page range "${part}" is outside 1–${maxPages}.`);
      }
      for (let p = low; p <= high; p++) {
        result.add(p);
      }
    } else {
      const page = Number.parseInt(part, 10);
      if (Number.isNaN(page)) {
        throw new Error(`Invalid page number "${part}". Use numbers like 1-3, 5.`);
      }
      if (page < 1 || page > maxPages) {
        throw new Error(`Page "${part}" is outside valid range 1–${maxPages}.`);
      }
      result.add(page);
    }
  }
  return Array.from(result).sort((a, b) => a - b);
}

export function validateFileSelection(
  file: File,
  allowedExtensions: string[],
  maxSizeMb = 100
): { valid: boolean; error?: string } {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (!allowedExtensions.includes(ext)) {
    return {
      valid: false,
      error: `Unsupported file ".${ext || 'unknown'}". Expected: ${allowedExtensions.map((e) => `.${e}`).join(', ')}.`,
    };
  }
  const maxBytes = maxSizeMb * 1024 * 1024;
  if (file.size > maxBytes) {
    return {
      valid: false,
      error: `File "${file.name}" (${formatBytes(file.size)}) exceeds the ${maxSizeMb} MB local limit.`,
    };
  }
  return { valid: true };
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
