import { useRef, useState } from 'react';
import { Download, Moon, Shield, Sun, Trash2, Upload } from 'lucide-react';
import type { DeviceSession, WorkspaceSettings } from '../../types/workspace';

interface SettingsViewProps {
  settings: WorkspaceSettings;
  onUpdateSettings: (next: WorkspaceSettings) => void;
  deviceSession: DeviceSession | null;
  onOpenDeviceModal: () => void;
  onClearHistory: () => void;
  onClearLocalWorkspace: () => void;
  onExportWorkspace: () => void;
  onImportWorkspace: (jsonText: string) => void;
}

export function SettingsView({
  settings,
  onUpdateSettings,
  deviceSession,
  onOpenDeviceModal,
  onClearHistory,
  onClearLocalWorkspace,
  onExportWorkspace,
  onImportWorkspace,
}: SettingsViewProps) {
  const importRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="space-y-8 max-w-4xl">
      <div className="border-b border-zinc-200 dark:border-zinc-800 pb-5">
        <h1 className="text-xl sm:text-2xl font-display font-bold text-zinc-950 dark:text-white">
          Workspace Settings
        </h1>
        <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Configure appearance, default export parameters, local device persistence, and privacy controls.
        </p>
      </div>

      {/* Appearance & Language */}
      <section className="p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-5">
        <h2 className="text-sm font-display font-semibold text-zinc-950 dark:text-white">
          Appearance & Language
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-2">
              Theme Mode
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, theme: 'dark' })}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-medium border transition-colors ${
                  settings.theme === 'dark'
                    ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                    : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                Dark Mode
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, theme: 'light' })}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-medium border transition-colors ${
                  settings.theme === 'light'
                    ? 'bg-zinc-950 text-white border-zinc-950 dark:bg-white dark:text-zinc-950 dark:border-white'
                    : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300'
                }`}
              >
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
                Light Mode
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="settings-language"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-2"
            >
              Interface & OCR Preferred Language
            </label>
            <select
              id="settings-language"
              value={settings.language}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  language: e.target.value === 'bn' ? 'bn' : 'en',
                })
              }
              className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs text-zinc-900 dark:text-zinc-100"
            >
              <option value="en">English (Default)</option>
              <option value="bn">Bengali / English (বাংলা OCR Support)</option>
            </select>
          </div>
        </div>
      </section>

      {/* Default Document, PDF & Image Settings */}
      <section className="p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-5">
        <h2 className="text-sm font-display font-semibold text-zinc-950 dark:text-white">
          Default Export & Paper Standards
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="settings-paper"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
            >
              Default Paper Size
            </label>
            <select
              id="settings-paper"
              value={settings.defaultPaperSize}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  defaultPaperSize: e.target.value as WorkspaceSettings['defaultPaperSize'],
                })
              }
              className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs"
            >
              <option value="A4">A4 (210 × 297 mm)</option>
              <option value="A3">A3 (297 × 420 mm)</option>
              <option value="Letter">US Letter</option>
              <option value="Legal">US Legal</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="settings-dpi"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
            >
              Default Print & Passport DPI
            </label>
            <select
              id="settings-dpi"
              value={settings.defaultDpi}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  defaultDpi: Number(e.target.value) as 150 | 300 | 600,
                })
              }
              className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs"
            >
              <option value={150}>150 DPI (Compact Web)</option>
              <option value={300}>300 DPI (Print Standard)</option>
              <option value={600}>600 DPI (High Detail)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="settings-pdf-quality"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
            >
              Default PDF Export Mode
            </label>
            <select
              id="settings-pdf-quality"
              value={settings.defaultPdfQuality}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  defaultPdfQuality: e.target.value as WorkspaceSettings['defaultPdfQuality'],
                })
              }
              className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs"
            >
              <option value="standard">Standard Lossless</option>
              <option value="compressed">Compressed (Smaller Size)</option>
              <option value="high">High Resolution</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="settings-img-format"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
            >
              Default Image Format
            </label>
            <select
              id="settings-img-format"
              value={settings.defaultImageFormat}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  defaultImageFormat: e.target.value as WorkspaceSettings['defaultImageFormat'],
                })
              }
              className="w-full h-10 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs"
            >
              <option value="png">PNG (Lossless)</option>
              <option value="jpeg">JPG (Photo)</option>
              <option value="webp">WEBP (Modern Compact)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="settings-img-quality"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5"
            >
              Default Image Quality ({settings.defaultImageQuality}%)
            </label>
            <input
              id="settings-img-quality"
              type="range"
              min={30}
              max={100}
              value={settings.defaultImageQuality}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  defaultImageQuality: Number(e.target.value),
                })
              }
              className="w-full mt-2 accent-zinc-900 dark:accent-white"
            />
          </div>
        </div>
      </section>

      {/* Workspace Data & Device Identity */}
      <section className="p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-display font-semibold text-zinc-950 dark:text-white">
              Device Workspace & Storage Management
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {deviceSession?.active
                ? `Active Device ID: ${deviceSession.deviceId}`
                : 'Using stateless local mode. Activate Continue with This Device to save preferences across visits.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenDeviceModal}
            className="px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            {deviceSession?.active ? 'Manage Device Session' : 'Continue with This Device'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={onExportWorkspace}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Workspace
          </button>

          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Import Workspace
          </button>
          <input
            ref={importRef}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (file) onImportWorkspace(await file.text());
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={onClearHistory}
            className="px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            Clear Recent History
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/50 hover:bg-red-50 dark:hover:bg-red-950/30"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Clear Local Workspace
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(false);
                  onClearLocalWorkspace();
                }}
                className="px-3 py-2 text-xs font-medium rounded-lg bg-red-600 text-white"
              >
                Confirm Reset
              </button>
            </div>
          )}
        </div>
      </section>

      {/* About & Privacy */}
      <section className="p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-zinc-600 dark:text-zinc-300" aria-hidden="true" />
          <h2 className="text-sm font-display font-semibold text-zinc-950 dark:text-white">
            About Easy Enterprise & Privacy Architecture
          </h2>
        </div>
        <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
          Easy Enterprise processes PDFs, DOCX files, images, passport sheets, camera scans, and English/Bengali OCR locally inside your browser. Your uploaded files are never transmitted to an external storage server. For Bengali OCR (`ben`), Tesseract language training data is fetched on demand from the official Tesseract CDN if not already cached by your browser.
        </p>
        <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400 flex flex-wrap items-center justify-between gap-2">
          <span>Developer: Irfan Ahmed</span>
          <span>Copyright © 2026 Irfan Ahmed. All Rights Reserved.</span>
        </div>
      </section>
    </div>
  );
}
