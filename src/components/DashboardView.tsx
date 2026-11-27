import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Download,
  Pencil,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORIES, TOOLS_CATALOG, filterTools } from '../data/toolsCatalog';
import type {
  CategoryId,
  DeviceSession,
  ProjectRecord,
  ToolDefinition,
} from '../types/workspace';
import { formatBytes, formatRelativeTime } from '../utils/formatters';
import { ToolIcon } from './ToolIcon';

interface DashboardViewProps {
  onOpenTool: (tool: ToolDefinition) => void;
  onNavigateCategory: (category: CategoryId) => void;
  favorites: string[];
  onToggleFavorite: (toolId: string) => void;
  recentToolIds: string[];
  projects: ProjectRecord[];
  onRenameProject: (id: string, nextName: string) => void;
  onDeleteProject: (id: string) => void;
  onExportProjectsMetadata: () => void;
  deviceSession: DeviceSession | null;
  onOpenDeviceModal: () => void;
}

export function DashboardView({
  onOpenTool,
  onNavigateCategory,
  favorites,
  onToggleFavorite,
  recentToolIds,
  projects,
  onRenameProject,
  onDeleteProject,
  onExportProjectsMetadata,
  deviceSession,
  onOpenDeviceModal,
}: DashboardViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<'all' | CategoryId>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  const quickActionTools = useMemo(
    () => TOOLS_CATALOG.filter((t) => t.isQuickAction),
    []
  );

  const favoriteTools = useMemo(
    () =>
      favorites
        .map((id) => TOOLS_CATALOG.find((t) => t.id === id))
        .filter((t): t is ToolDefinition => Boolean(t)),
    [favorites]
  );

  const recentTools = useMemo(
    () =>
      recentToolIds
        .map((id) => TOOLS_CATALOG.find((t) => t.id === id))
        .filter((t): t is ToolDefinition => Boolean(t)),
    [recentToolIds]
  );

  const filteredTools = useMemo(
    () =>
      filterTools(
        TOOLS_CATALOG,
        searchQuery,
        selectedFilter === 'all' ? undefined : selectedFilter
      ),
    [searchQuery, selectedFilter]
  );

  const toolCategories = useMemo(
    () =>
      CATEGORIES.filter(
        (c) => c.id !== 'dashboard' && c.id !== 'projects' && c.id !== 'settings'
      ),
    []
  );

  return (
    <div className="space-y-8">
      {/* Hero & Universal Search */}
      <section className="border-b border-zinc-200 dark:border-zinc-800 pb-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2.5">
            <h1 className="text-2xl sm:text-4xl font-display font-bold tracking-tight text-zinc-950 dark:text-white text-balance">
              Everything You Need. One Simple Workspace.
            </h1>
            <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Edit PDFs, process documents, enhance photos, create passport pictures and print files — all in one place.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenDeviceModal}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <ShieldCheck className="w-4 h-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
              <span>
                {deviceSession?.active
                  ? `Device Workspace Active (${deviceSession.deviceId.slice(0, 12)})`
                  : 'Local Browser Mode · Save on This Device'}
              </span>
            </button>
          </div>
        </div>

        {/* Universal Search Bar */}
        <div className="mt-6 max-w-2xl relative">
          <Search
            className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <label htmlFor="universal-tool-search" className="sr-only">
            Search any tool or feature
          </label>
          <input
            id="universal-tool-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder='Search tools — e.g. "Merge PDF", "Passport Photo", "Compress Image", "Extract Text"'
            className="w-full h-11 pl-10 pr-10 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm text-zinc-950 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-zinc-300"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear tool search"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </section>

      {/* Live Search Results when searching */}
      {searchQuery.trim() ? (
        <section aria-labelledby="search-results-heading" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2
              id="search-results-heading"
              className="text-sm font-display font-semibold text-zinc-900 dark:text-zinc-100"
            >
              Matching Tools ({filteredTools.length})
            </h2>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              Reset search
            </button>
          </div>
          {filteredTools.length === 0 ? (
            <div className="p-8 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-center">
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                No tools match "{searchQuery}"
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                Try searching for PDF, DOCX, Passport, OCR, Scan, Print, or Batch.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredTools.map((tool) => (
                <ToolCard
                  key={tool.id}
                  tool={tool}
                  isFavorite={favorites.includes(tool.id)}
                  onToggleFavorite={() => onToggleFavorite(tool.id)}
                  onOpen={() => onOpenTool(tool)}
                />
              ))}
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Quick Actions */}
          <section aria-labelledby="quick-actions-heading" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2
                id="quick-actions-heading"
                className="text-sm font-display font-semibold text-zinc-900 dark:text-zinc-100"
              >
                Quick Actions
              </h2>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                Direct local processing
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9 gap-2.5">
              {quickActionTools.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onOpenTool(tool)}
                  className="group flex flex-col items-start gap-2.5 p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-zinc-400 dark:hover:border-zinc-600 transition-all text-left min-h-[92px]"
                >
                  <div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 flex items-center justify-center group-hover:bg-zinc-950 group-hover:text-white dark:group-hover:bg-white dark:group-hover:text-zinc-950 transition-colors">
                    <ToolIcon name={tool.iconName} className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100 leading-tight">
                    {tool.name}
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* Favorites & Recently Used */}
          {(favoriteTools.length > 0 || recentTools.length > 0) && (
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-display font-semibold text-zinc-900 dark:text-zinc-100">
                    Pinned Favorites
                  </h2>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {favoriteTools.length} pinned
                  </span>
                </div>
                {favoriteTools.length === 0 ? (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800">
                    Click the star icon on any tool card to pin it here.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {favoriteTools.map((tool) => (
                      <ToolCard
                        key={tool.id}
                        tool={tool}
                        isFavorite
                        onToggleFavorite={() => onToggleFavorite(tool.id)}
                        onOpen={() => onOpenTool(tool)}
                        compact
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-display font-semibold text-zinc-900 dark:text-zinc-100">
                    Recently Used Tools
                  </h2>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    Session activity
                  </span>
                </div>
                {recentTools.length === 0 ? (
                  <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-2.5">
                    <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Tools you open will appear here for one-click return.</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {recentTools.slice(0, 4).map((tool) => (
                      <ToolCard
                        key={tool.id}
                        tool={tool}
                        isFavorite={favorites.includes(tool.id)}
                        onToggleFavorite={() => onToggleFavorite(tool.id)}
                        onOpen={() => onOpenTool(tool)}
                        compact
                      />
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* All Tools with Category Filter */}
          <section aria-labelledby="all-tools-heading" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2
                id="all-tools-heading"
                className="text-sm font-display font-semibold text-zinc-900 dark:text-zinc-100"
              >
                All Studio Tools
              </h2>
              <div
                role="tablist"
                aria-label="Filter tools by category"
                className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedFilter === 'all'}
                  onClick={() => setSelectedFilter('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                    selectedFilter === 'all'
                      ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-800'
                  }`}
                >
                  All Tools
                </button>
                {toolCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={selectedFilter === cat.id}
                    onClick={() => setSelectedFilter(cat.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                      selectedFilter === cat.id
                        ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                        : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {cat.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredTools.map((tool) => (
                <ToolCard
                  key={tool.id}
                  tool={tool}
                  isFavorite={favorites.includes(tool.id)}
                  onToggleFavorite={() => onToggleFavorite(tool.id)}
                  onOpen={() => onOpenTool(tool)}
                />
              ))}
            </div>
          </section>

          {/* Recent Projects directly on Dashboard */}
          <section aria-labelledby="recent-projects-heading" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2
                  id="recent-projects-heading"
                  className="text-sm font-display font-semibold text-zinc-900 dark:text-zinc-100"
                >
                  Recent Projects & Local History
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Stored locally in browser IndexedDB. Clearing browser storage removes temporary local records.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {projects.length > 0 && (
                  <button
                    type="button"
                    onClick={onExportProjectsMetadata}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    Export Metadata
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onNavigateCategory('projects')}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  Manage All
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {projects.length === 0 ? (
              <div className="p-6 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    No recent files processed yet
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Open any PDF, Document, Photo, Passport, or OCR tool above — your saved outputs and metadata will appear here automatically.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenTool(TOOLS_CATALOG[0])}
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
                >
                  Open PDF Studio
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      <th className="py-2.5 px-4">Project Name</th>
                      <th className="py-2.5 px-4">Operation</th>
                      <th className="py-2.5 px-4">Formats</th>
                      <th className="py-2.5 px-4 text-right">Size</th>
                      <th className="py-2.5 px-4 text-right">Updated</th>
                      <th className="py-2.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800 text-xs">
                    {projects.slice(0, 6).map((proj) => (
                      <tr
                        key={proj.id}
                        className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors"
                      >
                        <td className="py-2.5 px-4 font-medium text-zinc-900 dark:text-zinc-100 max-w-[220px] truncate">
                          {editingId === proj.id ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                if (draftName.trim()) {
                                  onRenameProject(proj.id, draftName.trim());
                                }
                                setEditingId(null);
                              }}
                              className="flex items-center gap-1.5"
                            >
                              <input
                                type="text"
                                value={draftName}
                                onChange={(e) => setDraftName(e.target.value)}
                                aria-label="New project name"
                                className="px-2 py-1 text-xs rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 w-36"
                                autoFocus
                              />
                              <button
                                type="submit"
                                className="px-2 py-1 text-[11px] rounded bg-zinc-900 text-white dark:bg-white dark:text-zinc-950"
                              >
                                Save
                              </button>
                            </form>
                          ) : (
                            proj.name
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-zinc-600 dark:text-zinc-400">
                          {proj.action}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                          {proj.inputFormat} → {proj.outputFormat}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-zinc-600 dark:text-zinc-400">
                          {formatBytes(proj.sizeBytes)}
                        </td>
                        <td className="py-2.5 px-4 text-right text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                          {formatRelativeTime(proj.updatedAt)}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(proj.id);
                              setDraftName(proj.name);
                            }}
                            aria-label={`Rename project ${proj.name}`}
                            className="p-1.5 rounded text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteProject(proj.id)}
                            aria-label={`Delete project ${proj.name}`}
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
          </section>
        </>
      )}
    </div>
  );
}

function ToolCard({
  tool,
  isFavorite,
  onToggleFavorite,
  onOpen,
  compact = false,
}: {
  tool: ToolDefinition;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onOpen: () => void;
  compact?: boolean;
}) {
  return (
    <div className="group flex flex-col justify-between p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 flex items-center justify-center shrink-0">
            <ToolIcon name={tool.iconName} className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-display font-semibold text-zinc-950 dark:text-white truncate">
              {tool.name}
            </h3>
            {!compact && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 line-clamp-2 leading-relaxed">
                {tool.description}
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleFavorite}
          aria-label={isFavorite ? `Unpin ${tool.name} from favorites` : `Pin ${tool.name} to favorites`}
          className={`p-1.5 rounded-lg transition-colors shrink-0 ${
            isFavorite
              ? 'text-zinc-950 dark:text-white'
              : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
          }`}
        >
          <Star className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3.5 pt-3 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between">
        <span className="text-[11px] text-zinc-500 dark:text-zinc-400 capitalize">
          {tool.category}
        </span>
        <button
          type="button"
          onClick={onOpen}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-zinc-200 transition-colors whitespace-nowrap"
        >
          Open Tool
          <ArrowRight className="w-3 h-3" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
