import type {
  DeviceSession,
  ProjectRecord,
  WorkspaceSettings,
} from '../types/workspace';

export const DEFAULT_SETTINGS: WorkspaceSettings = {
  theme: 'dark',
  language: 'en',
  defaultPaperSize: 'A4',
  defaultOrientation: 'portrait',
  defaultDpi: 300,
  defaultPdfQuality: 'standard',
  defaultImageFormat: 'png',
  defaultImageQuality: 90,
};

export interface WorkspaceSnapshot {
  version: 1;
  exportedAt: string;
  deviceSession: DeviceSession | null;
  settings: WorkspaceSettings;
  favorites: string[];
  recentTools: string[];
  projects: ProjectRecord[];
}

const STORAGE_KEYS = {
  DEVICE: 'ee_device_session_v1',
  SETTINGS: 'ee_settings_v1',
  FAVORITES: 'ee_favorites_v1',
  RECENT_TOOLS: 'ee_recent_tools_v1',
  PROJECTS_FALLBACK: 'ee_projects_fallback_v1',
  THEME: 'ee_theme',
};

const DB_NAME = 'easy_enterprise_db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const STORE_FILES = 'files';

export function generateSecureId(prefix = 'dev'): string {
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex.slice(0, 8)}_${hex.slice(8, 20)}`;
}

export function generateRecoveryCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(12);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]);
  return `EE-${chars.slice(0, 4).join('')}-${chars.slice(4, 8).join('')}-${chars.slice(8, 12).join('')}`;
}

export function createDeviceSession(label = 'This Browser Workspace'): DeviceSession {
  const now = new Date().toISOString();
  return {
    active: true,
    deviceId: generateSecureId('dev'),
    sessionToken: generateSecureId('tok'),
    activatedAt: now,
    lastSeenAt: now,
    label,
    recoveryCode: generateRecoveryCode(),
  };
}

export function parseAndValidateWorkspaceImport(rawJson: string): WorkspaceSnapshot {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Invalid JSON file. Please select a valid Easy Enterprise workspace backup.');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Workspace backup has an unexpected structure.');
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.version !== 1) {
    throw new Error('Unsupported workspace backup version.');
  }
  const favorites = Array.isArray(obj.favorites)
    ? obj.favorites.filter((x): x is string => typeof x === 'string')
    : [];
  const recentTools = Array.isArray(obj.recentTools)
    ? obj.recentTools.filter((x): x is string => typeof x === 'string')
    : [];
  const projects = Array.isArray(obj.projects)
    ? obj.projects.filter(
        (p): p is ProjectRecord =>
          Boolean(p) &&
          typeof p === 'object' &&
          typeof (p as ProjectRecord).id === 'string' &&
          typeof (p as ProjectRecord).name === 'string'
      )
    : [];
  const rawSettings = (obj.settings && typeof obj.settings === 'object' ? obj.settings : {}) as Partial<WorkspaceSettings>;
  const settings: WorkspaceSettings = {
    ...DEFAULT_SETTINGS,
    ...rawSettings,
    theme: rawSettings.theme === 'light' ? 'light' : 'dark',
    language: rawSettings.language === 'bn' ? 'bn' : 'en',
  };
  let deviceSession: DeviceSession | null = null;
  if (obj.deviceSession && typeof obj.deviceSession === 'object') {
    const ds = obj.deviceSession as Partial<DeviceSession>;
    if (typeof ds.deviceId === 'string' && typeof ds.sessionToken === 'string') {
      deviceSession = {
        active: true,
        deviceId: ds.deviceId,
        sessionToken: ds.sessionToken,
        activatedAt: typeof ds.activatedAt === 'string' ? ds.activatedAt : new Date().toISOString(),
        lastSeenAt: new Date().toISOString(),
        label: typeof ds.label === 'string' ? ds.label : 'Restored Browser Workspace',
        recoveryCode: typeof ds.recoveryCode === 'string' ? ds.recoveryCode : generateRecoveryCode(),
      };
    }
  }
  return {
    version: 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    deviceSession,
    settings,
    favorites,
    recentTools,
    projects,
  };
}

function openWorkspaceDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
          db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_FILES)) {
          db.createObjectStore(STORE_FILES, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function loadDeviceSession(): DeviceSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DEVICE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DeviceSession;
    if (!parsed || !parsed.deviceId || !parsed.active) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveDeviceSession(session: DeviceSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(STORAGE_KEYS.DEVICE);
    } else {
      localStorage.setItem(STORAGE_KEYS.DEVICE, JSON.stringify(session));
    }
  } catch {
    // ignore quota errors
  }
}

export function loadSettings(): WorkspaceSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<WorkspaceSettings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: WorkspaceSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    localStorage.setItem(STORAGE_KEYS.THEME, settings.theme);
  } catch {
    // ignore
  }
}

export function loadFavorites(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.FAVORITES);
    if (!raw) return ['pdf-editor', 'passport-photo', 'ocr-extract', 'image-compress'];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveFavorites(favorites: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.FAVORITES, JSON.stringify(favorites));
  } catch {
    // ignore
  }
}

export function loadRecentTools(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.RECENT_TOOLS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveRecentTools(recent: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.RECENT_TOOLS, JSON.stringify(recent.slice(0, 8)));
  } catch {
    // ignore
  }
}

export async function loadProjects(): Promise<ProjectRecord[]> {
  const db = await openWorkspaceDb();
  if (!db) {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.PROJECTS_FALLBACK);
      return raw ? (JSON.parse(raw) as ProjectRecord[]) : [];
    } catch {
      return [];
    }
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_PROJECTS, 'readonly');
      const store = tx.objectStore(STORE_PROJECTS);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as ProjectRecord[]) || [];
        items.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
        resolve(items);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function saveProjectRecord(record: ProjectRecord): Promise<void> {
  const db = await openWorkspaceDb();
  if (!db) {
    try {
      const existing = await loadProjects();
      const updated = [record, ...existing.filter((p) => p.id !== record.id)].slice(0, 50);
      localStorage.setItem(STORAGE_KEYS.PROJECTS_FALLBACK, JSON.stringify(updated));
    } catch {
      // ignore
    }
    return;
  }
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_PROJECTS, 'readwrite');
      tx.objectStore(STORE_PROJECTS).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function deleteProjectRecord(id: string): Promise<void> {
  const db = await openWorkspaceDb();
  if (!db) {
    try {
      const existing = await loadProjects();
      localStorage.setItem(
        STORAGE_KEYS.PROJECTS_FALLBACK,
        JSON.stringify(existing.filter((p) => p.id !== id))
      );
    } catch {
      // ignore
    }
    return;
  }
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction([STORE_PROJECTS, STORE_FILES], 'readwrite');
      tx.objectStore(STORE_PROJECTS).delete(id);
      tx.objectStore(STORE_FILES).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearAllProjects(): Promise<void> {
  const db = await openWorkspaceDb();
  if (!db) {
    localStorage.removeItem(STORAGE_KEYS.PROJECTS_FALLBACK);
    return;
  }
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction([STORE_PROJECTS, STORE_FILES], 'readwrite');
      tx.objectStore(STORE_PROJECTS).clear();
      tx.objectStore(STORE_FILES).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearAllDeviceData(): Promise<void> {
  await clearAllProjects();
  saveDeviceSession(null);
  saveRecentTools([]);
  localStorage.removeItem(STORAGE_KEYS.FAVORITES);
  localStorage.removeItem(STORAGE_KEYS.SETTINGS);
  localStorage.removeItem(STORAGE_KEYS.THEME);
}
