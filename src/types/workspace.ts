export type CategoryId =
  | 'dashboard'
  | 'pdf'
  | 'document'
  | 'image'
  | 'passport'
  | 'ocr'
  | 'scan'
  | 'print'
  | 'conversion'
  | 'batch'
  | 'projects'
  | 'settings';

export type StudioId =
  | 'dashboard'
  | 'pdf'
  | 'document'
  | 'image'
  | 'passport'
  | 'ocr'
  | 'scan'
  | 'print'
  | 'conversion'
  | 'batch'
  | 'projects'
  | 'settings';

export type PaperSize = 'A4' | 'A3' | 'Letter' | 'Legal' | 'Custom';
export type Orientation = 'portrait' | 'landscape';
export type ThemeMode = 'dark' | 'light';
export type LanguageCode = 'en' | 'bn';

export interface ToolDefinition {
  id: string;
  name: string;
  description: string;
  category: Exclude<CategoryId, 'dashboard' | 'projects' | 'settings'>;
  studio: Exclude<StudioId, 'dashboard' | 'projects' | 'settings'>;
  mode?: string;
  keywords: string[];
  iconName: string;
  isQuickAction?: boolean;
}

export interface CategoryDefinition {
  id: CategoryId;
  label: string;
  shortLabel: string;
  description: string;
  iconName: string;
}

export interface ProjectRecord {
  id: string;
  name: string;
  kind: 'pdf' | 'document' | 'image' | 'passport' | 'ocr' | 'scan' | 'conversion' | 'batch';
  action: string;
  inputFormat: string;
  outputFormat: string;
  sizeBytes: number;
  createdAt: string;
  updatedAt: string;
  previewText?: string;
  deviceId?: string;
}

export interface DeviceSession {
  active: boolean;
  deviceId: string;
  sessionToken: string;
  activatedAt: string;
  lastSeenAt: string;
  label: string;
  recoveryCode: string;
}

export interface WorkspaceSettings {
  theme: ThemeMode;
  language: LanguageCode;
  defaultPaperSize: PaperSize;
  defaultOrientation: Orientation;
  defaultDpi: 150 | 300 | 600;
  defaultPdfQuality: 'standard' | 'compressed' | 'high';
  defaultImageFormat: 'png' | 'jpeg' | 'webp';
  defaultImageQuality: number;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
}
