import {
  LayoutDashboard,
  ScanSearch,
  Upload,
  BarChart3,
  History,
  Cpu,
  Bell,
  Shield,
  X,
} from 'lucide-react';

export type PageId =
  | 'dashboard'
  | 'analyzer'
  | 'batch'
  | 'analytics'
  | 'history'
  | 'model'
  | 'alerts';

interface SidebarProps {
  current: PageId;
  onNavigate: (page: PageId) => void;
  isOpen: boolean;
  onClose: () => void;
}

const navItems: { id: PageId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'analyzer', label: 'AI Traffic Analyzer', icon: ScanSearch },
  { id: 'batch', label: 'Batch Data Analysis', icon: Upload },
  { id: 'analytics', label: 'Attack Analytics', icon: BarChart3 },
  { id: 'history', label: 'Detection History', icon: History },
  { id: 'model', label: 'Model Information', icon: Cpu },
  { id: 'alerts', label: 'Security Alerts', icon: Bell },
];

export function Sidebar({ current, onNavigate, isOpen, onClose }: SidebarProps) {
  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm md:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={`fixed left-0 top-0 z-40 h-screen w-64 transform border-r border-slate-700/50 bg-slate-900/95 backdrop-blur-xl transition-transform duration-300 md:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-full flex-col">
          {/* Logo */}
          <div className="flex items-center justify-between border-b border-slate-700/50 px-5 py-5">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-cyan-500/10 p-2">
                <Shield className="h-6 w-6 text-cyan-400" />
              </div>
              <div>
                <h1 className="text-sm font-bold text-slate-100">NetGuard AI</h1>
                <p className="text-xs text-slate-500">Intrusion Detection</p>
              </div>
            </div>
            <button onClick={onClose} className="md:hidden text-slate-400 hover:text-slate-200">
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Nav */}
          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = current === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onNavigate(item.id)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all ${
                    active
                      ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20'
                      : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Footer */}
          <div className="border-t border-slate-700/50 px-5 py-4">
            <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2">
              <p className="text-xs font-medium text-amber-400">Prototype Mode</p>
              <p className="mt-0.5 text-xs text-slate-500">Mock predictions — ML model not yet trained</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
