import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  BookOpen,
  Briefcase,
  Bus,
  Code2,
  GraduationCap,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  Radio,
  ShoppingBag,
  Sprout,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PROJECTS_LIST } from '../utils/formatters';
import EmbedScriptsModal from './EmbedScriptsModal';

const PROJECT_ICONS = {
  mandi: Sprout,
  bus: Bus,
  studifyo: BookOpen,
  linkshortner: Link2,
  student: GraduationCap,
  ecommerce: ShoppingBag,
  portfolio: Briefcase,
};

const NAV_ITEMS = [
  { to: '/', label: 'All Projects', icon: LayoutDashboard, end: true },
  ...PROJECTS_LIST.map((project) => ({
    to: `/${project.slug}`,
    label: project.shortName,
    icon: PROJECT_ICONS[project.slug] || Activity,
  })),
  { to: '/live', label: 'Live Visitors', icon: Radio },
];

export default function Layout({ children, socketConnected, realtimeStatus, title, subtitle }) {
  const effectiveStatus = realtimeStatus || (socketConnected ? 'live' : 'connecting');
  const statusStyles = {
    live: {
      badge: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
      dot: 'bg-emerald-400 animate-pulse',
      label: 'Live',
      hint: 'Connected via real-time WebSocket',
    },
    polling: {
      badge: 'bg-sky-500/10 text-sky-300 border-sky-500/30',
      dot: 'bg-sky-400 animate-pulse',
      label: 'Auto-Refresh',
      hint: 'Serverless REST polling active',
    },
    connecting: {
      badge: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
      dot: 'bg-amber-400',
      label: 'Connecting',
      hint: 'Connecting to backend telemetry stream',
    },
  };
  const currentStatus = statusStyles[effectiveStatus] || statusStyles.connecting;
  const { logout, admin } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scriptsOpen, setScriptsOpen] = useState(false);
  const [istClock, setIstClock] = useState('');

  useEffect(() => {
    const updateClock = () => {
      const formatted = new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      }).format(new Date());
      setIstClock(`${formatted} IST`);
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-slate-900/90 border-r border-slate-800/80">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-800/80">
          <div className="h-9 w-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
            <Activity className="h-5 w-5 text-emerald-400" />
          </div>
          <div>
            <p className="font-semibold tracking-tight text-white leading-none">ProjectPulse</p>
            <p className="text-[11px] text-slate-400 mt-1">Central Visitor Tracker</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 space-y-2.5">
          <button
            type="button"
            onClick={() => setScriptsOpen(true)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 transition-colors cursor-pointer"
          >
            <Code2 className="h-3.5 w-3.5" />
            Tracker Scripts
          </button>
          <div className="px-3 py-2 rounded-lg bg-slate-950/70 border border-slate-800 text-xs">
            <p className="text-slate-400">Signed in as</p>
            <p className="text-slate-200 font-medium truncate mt-0.5">{admin?.label || 'Admin'}</p>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-slate-900 border-r border-slate-800 flex flex-col z-10">
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <Activity className="h-5 w-5 text-emerald-400" />
                <span className="font-semibold text-white">ProjectPulse</span>
              </div>
              <button
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                        isActive
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-800 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setScriptsOpen(true);
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-emerald-300 bg-emerald-500/10 border border-emerald-500/25"
              >
                <Code2 className="h-3.5 w-3.5" />
                Tracker Scripts
              </button>
              <button
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-rose-300 bg-rose-500/10 border border-rose-500/25"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-slate-950/85 backdrop-blur-md border-b border-slate-800/80 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-semibold text-white truncate">{title}</h1>
              {subtitle && <p className="text-xs text-slate-400 truncate hidden sm:block">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline-flex items-center px-2.5 py-1 rounded-md bg-slate-900 border border-slate-800 text-xs text-slate-300 font-mono">
              {istClock}
            </span>
            <div
              title={currentStatus.hint}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${currentStatus.badge}`}
            >
              <span className={`h-2 w-2 rounded-full ${currentStatus.dot}`} />
              <span>{currentStatus.label}</span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 space-y-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>

      <EmbedScriptsModal open={scriptsOpen} onClose={() => setScriptsOpen(false)} />
    </div>
  );
}
