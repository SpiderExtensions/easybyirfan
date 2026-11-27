/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { CATEGORIES } from './data/toolsCatalog';
import type {
  CategoryId,
  DeviceSession,
  ProjectRecord,
  ToastMessage,
  ToolDefinition,
  WorkspaceSettings,
} from './types/workspace';
import {
  clearAllDeviceData,
  clearAllProjects,
  createDeviceSession,
  deleteProjectRecord,
  generateSecureId,
  loadDeviceSession,
  loadFavorites,
  loadProjects,
  loadRecentTools,
  loadSettings,
  parseAndValidateWorkspaceImport,
  saveDeviceSession,
  saveFavorites,
  saveProjectRecord,
  saveRecentTools,
  saveSettings,
  type WorkspaceSnapshot,
} from './utils/deviceWorkspace';
import { triggerBlobDownload } from './utils/formatters';
import { TopBar } from './components/TopBar';
import { Sidebar } from './components/Sidebar';
import { DeviceModal } from './components/DeviceModal';
import { ToastContainer } from './components/ToastContainer';
import { DashboardView } from './components/DashboardView';
import { PdfStudio } from './components/studios/PdfStudio';
import { DocumentStudio } from './components/studios/DocumentStudio';
import { ImageStudio } from './components/studios/ImageStudio';
import { PassportStudio } from './components/studios/PassportStudio';
import { OcrStudio } from './components/studios/OcrStudio';
import { ScanStudio } from './components/studios/ScanStudio';
import { PrintCenter } from './components/studios/PrintCenter';
import { ConversionCenter } from './components/studios/ConversionCenter';
import { BatchStudio } from './components/studios/BatchStudio';
import { ProjectsView } from './components/studios/ProjectsView';
import { SettingsView } from './components/studios/SettingsView';

export default function App() {
  const [activeCategory, setActiveCategory] = useState<CategoryId>('dashboard');
  const [studioMode, setStudioMode] = useState<string | undefined>(undefined);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [deviceModalOpen, setDeviceModalOpen] = useState(false);

  const [settings, setSettings] = useState<WorkspaceSettings>(() => loadSettings());
  const [deviceSession, setDeviceSession] = useState<DeviceSession | null>(() => loadDeviceSession());
  const [favorites, setFavorites] = useState<string[]>(() => loadFavorites());
  const [recentToolIds, setRecentToolIds] = useState<string[]>(() => loadRecentTools());
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Apply dark/light theme class on root HTML element
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveSettings(settings);
  }, [settings]);

  // Load persisted projects from IndexedDB
  useEffect(() => {
    loadProjects().then(setProjects);
    if (deviceSession?.active) {
      const updated: DeviceSession = {
        ...deviceSession,
        lastSeenAt: new Date().toISOString(),
      };
      setDeviceSession(updated);
      saveDeviceSession(updated);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, message?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      setToasts((prev) => [...prev.slice(-1), { id, type, title, message }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    []
  );

  const handleNavigate = (category: CategoryId, mode?: string) => {
    setActiveCategory(category);
    setStudioMode(mode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenTool = (tool: ToolDefinition) => {
    const nextRecent = [tool.id, ...recentToolIds.filter((id) => id !== tool.id)].slice(0, 8);
    setRecentToolIds(nextRecent);
    saveRecentTools(nextRecent);
    handleNavigate(tool.studio, tool.mode);
  };

  const handleToggleFavorite = (toolId: string) => {
    setFavorites((prev) => {
      const exists = prev.includes(toolId);
      const next = exists ? prev.filter((id) => id !== toolId) : [toolId, ...prev];
      saveFavorites(next);
      return next;
    });
  };

  const handleRecordProject = useCallback(
    async (project: Omit<ProjectRecord, 'id' | 'createdAt' | 'updatedAt'>) => {
      const now = new Date().toISOString();
      const record: ProjectRecord = {
        ...project,
        id: generateSecureId('proj'),
        createdAt: now,
        updatedAt: now,
        deviceId: deviceSession?.deviceId,
      };
      await saveProjectRecord(record);
      setProjects((prev) => [record, ...prev]);
    },
    [deviceSession?.deviceId]
  );

  const handleRenameProject = async (id: string, nextName: string) => {
    const target = projects.find((p) => p.id === id);
    if (!target) return;
    const updated: ProjectRecord = {
      ...target,
      name: nextName,
      updatedAt: new Date().toISOString(),
    };
    await saveProjectRecord(updated);
    setProjects((prev) => prev.map((p) => (p.id === id ? updated : p)));
    notify('success', 'Project renamed', nextName);
  };

  const handleDeleteProject = async (id: string) => {
    await deleteProjectRecord(id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
    notify('info', 'Project removed');
  };

  const handleClearHistory = async () => {
    await clearAllProjects();
    setProjects([]);
    setRecentToolIds([]);
    saveRecentTools([]);
    notify('info', 'Recent history cleared');
  };

  const handleExportProjectsMetadata = () => {
    const blob = new Blob([JSON.stringify(projects, null, 2)], { type: 'application/json' });
    triggerBlobDownload(blob, 'easy-enterprise-projects-metadata.json');
    notify('success', 'Metadata exported');
  };

  const handleActivateDevice = () => {
    const session = createDeviceSession('This Browser Workspace');
    setDeviceSession(session);
    saveDeviceSession(session);
    setDeviceModalOpen(false);
    notify(
      'success',
      'Device Workspace Active',
      `Your preferences and project history are saved to ${session.deviceId}.`
    );
  };

  const handleForgetDevice = () => {
    setDeviceSession(null);
    saveDeviceSession(null);
    setDeviceModalOpen(false);
    notify('info', 'Device forgotten', 'Your browser session identifier was removed.');
  };

  const handleClearDeviceData = async () => {
    await clearAllDeviceData();
    setDeviceSession(null);
    setProjects([]);
    setRecentToolIds([]);
    setFavorites([]);
    setDeviceModalOpen(false);
    notify('info', 'Device workspace cleared', 'All local browser history and preferences were wiped.');
  };

  const handleExportWorkspace = () => {
    const snapshot: WorkspaceSnapshot = {
      version: 1,
      exportedAt: new Date().toISOString(),
      deviceSession,
      settings,
      favorites,
      recentTools: recentToolIds,
      projects,
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    triggerBlobDownload(blob, 'easy-enterprise-workspace.json');
    notify('success', 'Workspace backup downloaded');
  };

  const handleImportWorkspace = async (jsonText: string) => {
    try {
      const snapshot = parseAndValidateWorkspaceImport(jsonText);
      setSettings(snapshot.settings);
      saveSettings(snapshot.settings);
      setFavorites(snapshot.favorites);
      saveFavorites(snapshot.favorites);
      setRecentToolIds(snapshot.recentTools);
      saveRecentTools(snapshot.recentTools);
      if (snapshot.deviceSession) {
        setDeviceSession(snapshot.deviceSession);
        saveDeviceSession(snapshot.deviceSession);
      }
      for (const proj of snapshot.projects) {
        await saveProjectRecord(proj);
      }
      setProjects(await loadProjects());
      setDeviceModalOpen(false);
      notify(
        'success',
        'Workspace restored',
        `Loaded ${snapshot.projects.length} project record(s) and settings.`
      );
    } catch (err) {
      notify('error', 'Import failed', (err as Error).message);
    }
  };

  const activeCategoryMeta = CATEGORIES.find((c) => c.id === activeCategory);

  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 text-zinc-950 dark:bg-[#09090b] dark:text-zinc-100">
      <TopBar
        activeCategory={activeCategory}
        onNavigate={(cat) => handleNavigate(cat)}
        onOpenMobileMenu={() => setMobileMenuOpen(true)}
        deviceSession={deviceSession}
        onOpenDeviceModal={() => setDeviceModalOpen(true)}
      />

      <div className="flex-1 flex min-w-0">
        <Sidebar
          activeCategory={activeCategory}
          onSelectCategory={(cat) => handleNavigate(cat)}
          favoritesCount={favorites.length}
          projectsCount={projects.length}
          theme={settings.theme}
          onToggleTheme={() =>
            setSettings((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' }))
          }
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <main className="flex-1 min-w-0 flex flex-col">
          <div className="flex-1 max-w-[1320px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
            {/* Contextual Breadcrumb when inside a studio */}
            {activeCategory !== 'dashboard' && (
              <div className="mb-5 flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 no-print">
                <button
                  type="button"
                  onClick={() => handleNavigate('dashboard')}
                  className="hover:text-zinc-950 dark:hover:text-white transition-colors font-medium"
                >
                  Dashboard
                </button>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="text-zinc-900 dark:text-zinc-100 font-medium">
                  {activeCategoryMeta?.label ?? activeCategory}
                </span>
              </div>
            )}

            {activeCategory === 'dashboard' && (
              <DashboardView
                onOpenTool={handleOpenTool}
                onNavigateCategory={(cat) => handleNavigate(cat)}
                favorites={favorites}
                onToggleFavorite={handleToggleFavorite}
                recentToolIds={recentToolIds}
                projects={projects}
                onRenameProject={handleRenameProject}
                onDeleteProject={handleDeleteProject}
                onExportProjectsMetadata={handleExportProjectsMetadata}
                deviceSession={deviceSession}
                onOpenDeviceModal={() => setDeviceModalOpen(true)}
              />
            )}

            {activeCategory === 'pdf' && (
              <PdfStudio
                initialMode={studioMode}
                onNotify={notify}
                onRecordProject={handleRecordProject}
              />
            )}

            {activeCategory === 'document' && (
              <DocumentStudio
                initialMode={studioMode}
                defaultPaperSize={settings.defaultPaperSize}
                onNotify={notify}
                onRecordProject={handleRecordProject}
              />
            )}

            {activeCategory === 'image' && (
              <ImageStudio
                initialMode={studioMode}
                defaultFormat={settings.defaultImageFormat}
                defaultQuality={settings.defaultImageQuality}
                onNotify={notify}
                onRecordProject={handleRecordProject}
              />
            )}

            {activeCategory === 'passport' && (
              <PassportStudio
                defaultDpi={settings.defaultDpi}
                onNotify={notify}
                onRecordProject={handleRecordProject}
              />
            )}

            {activeCategory === 'ocr' && (
              <OcrStudio
                defaultLanguage={settings.language}
                onNotify={notify}
                onRecordProject={handleRecordProject}
              />
            )}

            {activeCategory === 'scan' && (
              <ScanStudio onNotify={notify} onRecordProject={handleRecordProject} />
            )}

            {activeCategory === 'print' && (
              <PrintCenter defaultPaperSize={settings.defaultPaperSize} onNotify={notify} />
            )}

            {activeCategory === 'conversion' && (
              <ConversionCenter
                defaultPaperSize={settings.defaultPaperSize}
                onNotify={notify}
                onRecordProject={handleRecordProject}
              />
            )}

            {activeCategory === 'batch' && (
              <BatchStudio onNotify={notify} onRecordProject={handleRecordProject} />
            )}

            {activeCategory === 'projects' && (
              <ProjectsView
                projects={projects}
                onRename={handleRenameProject}
                onDelete={handleDeleteProject}
                onClearAll={handleClearHistory}
                onExportMetadata={handleExportProjectsMetadata}
                onOpenStudio={(kind) => {
                  const map: Record<ProjectRecord['kind'], CategoryId> = {
                    pdf: 'pdf',
                    document: 'document',
                    image: 'image',
                    passport: 'passport',
                    ocr: 'ocr',
                    scan: 'scan',
                    conversion: 'conversion',
                    batch: 'batch',
                  };
                  handleNavigate(map[kind] || 'dashboard');
                }}
              />
            )}

            {activeCategory === 'settings' && (
              <SettingsView
                settings={settings}
                onUpdateSettings={setSettings}
                deviceSession={deviceSession}
                onOpenDeviceModal={() => setDeviceModalOpen(true)}
                onClearHistory={handleClearHistory}
                onClearLocalWorkspace={handleClearDeviceData}
                onExportWorkspace={handleExportWorkspace}
                onImportWorkspace={handleImportWorkspace}
              />
            )}
          </div>

          <footer className="border-t border-zinc-200 dark:border-zinc-800 px-4 sm:px-6 lg:px-8 py-4 text-xs text-zinc-500 dark:text-zinc-400 flex flex-col sm:flex-row sm:items-center justify-between gap-2 no-print">
            <span>Developed by Irfan Ahmed</span>
            <span>Copyright © 2026 Irfan Ahmed. All Rights Reserved.</span>
          </footer>
        </main>
      </div>

      <DeviceModal
        isOpen={deviceModalOpen}
        onClose={() => setDeviceModalOpen(false)}
        session={deviceSession}
        onActivateDevice={handleActivateDevice}
        onForgetDevice={handleForgetDevice}
        onClearDeviceData={handleClearDeviceData}
        onExportWorkspace={handleExportWorkspace}
        onImportWorkspace={handleImportWorkspace}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
