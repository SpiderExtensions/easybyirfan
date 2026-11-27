import { useRef, useState } from 'react';
import { Download, KeyRound, ShieldCheck, Trash2, Upload, X } from 'lucide-react';
import type { DeviceSession } from '../types/workspace';
import { formatRelativeTime } from '../utils/formatters';

interface DeviceModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: DeviceSession | null;
  onActivateDevice: () => void;
  onForgetDevice: () => void;
  onClearDeviceData: () => void;
  onExportWorkspace: () => void;
  onImportWorkspace: (jsonText: string) => void;
}

export function DeviceModal({
  isOpen,
  onClose,
  session,
  onActivateDevice,
  onForgetDevice,
  onClearDeviceData,
  onExportWorkspace,
  onImportWorkspace,
}: DeviceModalProps) {
  const importInputRef = useRef<HTMLInputElement>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  if (!isOpen) return null;

  const handleImportFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    onImportWorkspace(text);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="device-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-zinc-700 dark:text-zinc-300" aria-hidden="true" />
            <h2 id="device-modal-title" className="text-base font-display font-semibold">
              Continue with This Device
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Continue with This Device dialog"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <p className="text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed">
            Your workspace can be remembered on this device so you can access your saved projects again later. No email, password, or traditional registration is required.
          </p>

          {session?.active ? (
            <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-zinc-900 dark:text-white">
                  Device Workspace Active
                </span>
                <span className="text-zinc-500 dark:text-zinc-400">
                  Activated {formatRelativeTime(session.activatedAt)}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400 block">Browser Device ID</span>
                  <span className="font-mono text-zinc-800 dark:text-zinc-200">{session.deviceId}</span>
                </div>
                <div>
                  <span className="text-zinc-500 dark:text-zinc-400 block">Recovery Code</span>
                  <span className="font-mono text-zinc-800 dark:text-zinc-200 flex items-center gap-1">
                    <KeyRound className="w-3 h-3" aria-hidden="true" />
                    {session.recoveryCode}
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed pt-1">
                Easy Enterprise uses a secure random browser identifier rather than an IP address. Clearing browser storage, using private browsing, or switching devices can affect automatic restoration — export a workspace backup for cross-device recovery.
              </p>
            </div>
          ) : (
            <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 space-y-2">
              <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                Optional Local Device Memory
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                All PDF, document, image, and OCR tools work immediately without activating this option. Choosing Continue with This Device saves a random device identifier locally to remember your pinned tools, preferences, and project history.
              </p>
            </div>
          )}

          {/* Export / Import / Forget / Clear */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onExportWorkspace}
              className="flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Export My Workspace
            </button>

            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
            >
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Import My Workspace
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={(e) => {
                handleImportFile(e.target.files?.[0]);
                e.target.value = '';
              }}
              aria-label="Import Workspace JSON file"
            />
          </div>

          {session?.active && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={onForgetDevice}
                className="px-3 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition-colors"
              >
                Forget This Device
              </button>

              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Clear Device Data
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-2.5 py-1.5 text-xs rounded-md border border-zinc-300 dark:border-zinc-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmClear(false);
                      onClearDeviceData();
                    }}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-md bg-red-600 text-white hover:bg-red-700"
                  >
                    Confirm Clear All
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-zinc-50 dark:bg-zinc-900/60 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            {session?.active ? 'Close' : 'Not Now'}
          </button>
          {!session?.active && (
            <button
              type="button"
              onClick={onActivateDevice}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200 transition-colors"
            >
              Continue with This Device
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
