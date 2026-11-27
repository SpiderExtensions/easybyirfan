import { useState } from 'react';
import { Download, FolderClock, Pencil, Trash2 } from 'lucide-react';
import type { ProjectRecord } from '../../types/workspace';
import { formatBytes, formatRelativeTime } from '../../utils/formatters';

interface ProjectsViewProps {
  projects: ProjectRecord[];
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onExportMetadata: () => void;
  onOpenStudio: (kind: ProjectRecord['kind']) => void;
}

export function ProjectsView({
  projects,
  onRename,
  onDelete,
  onClearAll,
  onExportMetadata,
  onOpenStudio,
}: ProjectsViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200 dark:border-zinc-800 pb-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-display font-bold text-zinc-950 dark:text-white">
            Recent Projects & Workspace History
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Metadata is stored locally in your browser&apos;s IndexedDB. Temporary local entries are removed if you clear browser data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onExportMetadata}
            disabled={projects.length === 0}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 transition-colors"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export Project Metadata
          </button>

          {projects.length > 0 &&
            (!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Clear History
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-3 py-2 text-xs rounded-lg border border-zinc-300 dark:border-zinc-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmClear(false);
                    onClearAll();
                  }}
                  className="px-3 py-2 text-xs font-medium rounded-lg bg-red-600 text-white hover:bg-red-700"
                >
                  Confirm Clear
                </button>
              </div>
            ))}
        </div>
      </div>

      {projects.length === 0 ? (
        <div className="p-10 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-center space-y-3">
          <div className="w-11 h-11 rounded-xl border border-zinc-200 dark:border-zinc-800 mx-auto flex items-center justify-center text-zinc-500">
            <FolderClock className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="text-sm font-display font-semibold text-zinc-900 dark:text-white">
            Your Recent Projects list is empty
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
            Whenever you edit a PDF, convert a document, enhance a photo, create a passport sheet, or extract text, Easy Enterprise logs the project here.
          </p>
          <button
            type="button"
            onClick={() => onOpenStudio('pdf')}
            className="px-4 py-2 text-xs font-medium rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
          >
            Start in PDF Studio
          </button>
        </div>
      ) : (
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                <th className="py-3 px-4">Project Name</th>
                <th className="py-3 px-4">Studio</th>
                <th className="py-3 px-4">Operation</th>
                <th className="py-3 px-4">Conversion</th>
                <th className="py-3 px-4 text-right">Output Size</th>
                <th className="py-3 px-4 text-right">Updated</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-xs">
              {projects.map((p) => (
                <tr key={p.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                  <td className="py-3 px-4 font-medium text-zinc-900 dark:text-zinc-100">
                    {editingId === p.id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (draftName.trim()) onRename(p.id, draftName.trim());
                          setEditingId(null);
                        }}
                        className="flex items-center gap-2"
                      >
                        <input
                          type="text"
                          value={draftName}
                          onChange={(e) => setDraftName(e.target.value)}
                          aria-label="Project name"
                          className="px-2 py-1 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950"
                          autoFocus
                        />
                        <button
                          type="submit"
                          className="px-2.5 py-1 text-[11px] rounded bg-zinc-950 text-white dark:bg-white dark:text-zinc-950"
                        >
                          Save
                        </button>
                      </form>
                    ) : (
                      p.name
                    )}
                  </td>
                  <td className="py-3 px-4 capitalize text-zinc-600 dark:text-zinc-400">{p.kind}</td>
                  <td className="py-3 px-4 text-zinc-600 dark:text-zinc-400">{p.action}</td>
                  <td className="py-3 px-4 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                    {p.inputFormat} → {p.outputFormat}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-600 dark:text-zinc-400">
                    {formatBytes(p.sizeBytes)}
                  </td>
                  <td className="py-3 px-4 text-right text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                    {formatRelativeTime(p.updatedAt)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onOpenStudio(p.kind)}
                      className="px-2.5 py-1 text-[11px] font-medium rounded border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 mr-1.5"
                    >
                      Open Studio
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(p.id);
                        setDraftName(p.name);
                      }}
                      aria-label={`Rename ${p.name}`}
                      className="p-1.5 rounded text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(p.id)}
                      aria-label={`Delete ${p.name}`}
                      className="p-1.5 rounded text-zinc-500 hover:text-red-600 dark:hover:text-red-400"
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
