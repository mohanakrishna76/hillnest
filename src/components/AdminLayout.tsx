import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BedDouble, CalendarCheck2, ExternalLink, LayoutDashboard, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';

const ADMIN_NAV = [
  { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Bookings', to: '/admin/bookings', icon: CalendarCheck2 },
  { label: 'Rooms', to: '/admin/rooms', icon: BedDouble },
];

export function AdminLayout({
  title,
  breadcrumb,
  actions,
  children,
}: {
  title: string;
  breadcrumb?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const { profile, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate('/admin/login');
  };

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="px-6 py-5 border-b border-hairline flex items-center justify-between">
        <Link to="/admin/dashboard" className="font-display text-2xl font-semibold text-ink whitespace-nowrap">
          Hill Nest Resort
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden p-1.5 text-ink-muted hover:text-ink"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1">
        {ADMIN_NAV.map((item) => {
          const Icon = item.icon;
          const active =
            location.pathname === item.to ||
            (item.to === '/admin/bookings' && location.pathname.startsWith('/admin/bookings/'));
          return (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-pine text-white'
                  : 'text-ink-muted hover:text-ink hover:bg-surface-muted'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-hairline space-y-3">
        <Link
          to="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between px-3 py-2 rounded-md text-xs font-medium text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors"
        >
          <span>View Public Website</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>

        <div className="px-3 pt-2 border-t border-hairline">
          <p className="text-xs font-medium text-ink truncate">{profile?.displayName || 'Resort Owner'}</p>
          <p className="text-xs text-ink-muted truncate">{profile?.email}</p>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          className="flex items-center gap-2 w-full px-3 py-2 rounded-md text-sm font-medium text-ink-muted hover:text-red-700 hover:bg-red-50 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas text-ink flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-surface/95 backdrop-blur-md border-r border-hairline shrink-0 relative z-20">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-ink/40"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[85vw] bg-surface h-full border-r border-hairline flex flex-col">
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Content with Dashboard Background Image */}
      <div className="flex-1 min-w-0 flex flex-col relative overflow-x-clip">
        <div className="fixed inset-0 lg:left-64 z-0 pointer-events-none" aria-hidden="true">
          <img
            src="/assets/aistudio/image_20aa82fd.png"
            alt=""
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/35 to-black/55" />
        </div>

        <header className="sticky top-0 z-30 h-16 bg-surface/92 backdrop-blur-md border-b border-hairline px-5 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 -ml-2 rounded-md text-ink hover:bg-surface-muted"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-ink-muted truncate">
                {breadcrumb || `Owner Portal / ${title}`}
              </p>
              <h1 className="text-lg font-semibold text-ink truncate leading-tight">{title}</h1>
            </div>
          </div>

          {actions && <div className="flex items-center gap-3 shrink-0">{actions}</div>}
        </header>

        <main className="relative z-10 flex-1 p-5 sm:p-8 max-w-[1400px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
