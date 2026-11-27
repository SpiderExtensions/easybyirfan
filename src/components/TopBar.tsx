import { Menu } from 'lucide-react';
import type { CategoryId, DeviceSession } from '../types/workspace';

interface TopBarProps {
  activeCategory: CategoryId;
  onNavigate: (category: CategoryId) => void;
  onOpenMobileMenu: () => void;
  deviceSession: DeviceSession | null;
  onOpenDeviceModal: () => void;
}

const NAV_LINKS: Array<{ id: CategoryId; label: string }> = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'pdf', label: 'PDF Studio' },
  { id: 'image', label: 'Photo Studio' },
  { id: 'projects', label: 'Projects' },
  { id: 'settings', label: 'Settings' },
];

export function TopBar({
  activeCategory,
  onNavigate,
  onOpenMobileMenu,
  deviceSession,
  onOpenDeviceModal,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-14 border-b border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-[#09090b]/95 backdrop-blur-sm px-4 lg:px-6 flex items-center justify-between gap-8 no-print">
      {/* Zone 1: Brand Title */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open tool navigation menu"
          className="lg:hidden p-2 -ml-2 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors min-w-[40px] min-h-[40px] flex items-center justify-center"
        >
          <Menu className="w-5 h-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="text-base sm:text-lg font-display font-bold tracking-tight text-zinc-950 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-500"
        >
          Easy Enterprise
        </button>
      </div>

      {/* Zone 2: Concise single-line navigation links */}
      <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6">
        {NAV_LINKS.map((item) => {
          const active = activeCategory === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                active
                  ? 'border-zinc-950 text-zinc-950 dark:border-white dark:text-white'
                  : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: 1 Primary Action */}
      <div className="shrink-0">
        <button
          type="button"
          onClick={onOpenDeviceModal}
          className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
            deviceSession?.active
              ? 'border border-zinc-300 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 hover:bg-zinc-200 dark:hover:bg-zinc-800'
              : 'bg-zinc-950 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200'
          }`}
        >
          {deviceSession?.active ? 'Device Workspace Active' : 'Request Login'}
        </button>
      </div>
    </header>
  );
}
