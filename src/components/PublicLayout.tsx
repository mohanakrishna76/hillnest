import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';

const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'About', to: '/#about' },
  { label: 'Rooms', to: '/rooms' },
  { label: 'Gallery', to: '/gallery' },
  { label: 'Contact', to: '/#contact' },
];

export function PublicLayout({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  const handleAnchorNav = (to: string) => {
    setMobileOpen(false);
    if (to.startsWith('/#') && location.pathname === '/') {
      const id = to.slice(2);
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Strict 3-zone top bar contract: Wordmark | 5 Nav Links | 1 Primary CTA */}
      <header className="sticky top-0 z-40 bg-canvas/95 backdrop-blur-sm border-b border-hairline">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
          <Link
            to="/"
            className="font-display text-2xl sm:text-[26px] font-semibold tracking-tight text-ink whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine rounded-sm"
          >
            Hill Nest Resort
          </Link>

          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-7 text-sm font-medium text-ink-muted">
            {NAV_LINKS.map((item) => {
              const isActive = item.to === location.pathname;
              if (item.to.startsWith('/#')) {
                return (
                  <a
                    key={item.label}
                    href={item.to}
                    onClick={() => handleAnchorNav(item.to)}
                    className="hover:text-ink transition-colors whitespace-nowrap shrink-0 py-1 hover:underline underline-offset-4"
                  >
                    {item.label}
                  </a>
                );
              }
              return (
                <Link
                  key={item.label}
                  to={item.to}
                  className={`transition-colors whitespace-nowrap shrink-0 py-1 hover:text-ink ${
                    isActive ? 'text-ink underline underline-offset-4 decoration-pine' : 'hover:underline underline-offset-4'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              to="/admin/login"
              className="hidden sm:inline-flex items-center justify-center px-4 py-2.5 text-sm font-medium text-ink bg-surface border border-hairline hover:bg-surface-muted transition-colors rounded-md whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-pine"
            >
              Admin Login
            </Link>
            <Link
              to="/book"
              className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-white bg-pine hover:bg-pine-dark transition-colors rounded-md whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-pine"
            >
              Book Resort
            </Link>
            <button
              type="button"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((prev) => !prev)}
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-md text-ink hover:bg-surface-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pine"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="lg:hidden border-t border-hairline bg-surface px-5 py-4 space-y-1">
            {NAV_LINKS.map((item) =>
              item.to.startsWith('/#') ? (
                <a
                  key={item.label}
                  href={item.to}
                  onClick={() => handleAnchorNav(item.to)}
                  className="block py-2.5 text-sm font-medium text-ink hover:text-pine"
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.label}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="block py-2.5 text-sm font-medium text-ink hover:text-pine"
                >
                  {item.label}
                </Link>
              ),
            )}
            <div className="pt-3 mt-2 border-t border-hairline space-y-2">
              <Link
                to="/book"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center w-full px-5 py-3 text-sm font-medium text-white bg-pine hover:bg-pine-dark rounded-md"
              >
                Book Resort
              </Link>
              <Link
                to="/admin/login"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center w-full px-5 py-2.5 text-sm font-medium text-ink bg-surface border border-hairline hover:bg-surface-muted rounded-md"
              >
                Admin Login
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-hairline bg-surface-muted/70">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5">
            <p className="font-display text-2xl font-semibold text-ink">Hill Nest Resort</p>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted max-w-sm">
              Three quiet timber and stone suites overlooking misty pine valleys. Direct booking with instant room allocation and secure guest registration.
            </p>
          </div>
          <div className="md:col-span-3 space-y-2 text-sm">
            <p className="font-semibold text-ink mb-3">Explore</p>
            <div>
              <Link to="/" className="text-ink-muted hover:text-ink transition-colors">Home</Link>
            </div>
            <div>
              <Link to="/rooms" className="text-ink-muted hover:text-ink transition-colors">Rooms & Facilities</Link>
            </div>
            <div>
              <Link to="/gallery" className="text-ink-muted hover:text-ink transition-colors">Gallery</Link>
            </div>
            <div>
              <Link to="/book" className="text-ink-muted hover:text-ink transition-colors">Book Resort</Link>
            </div>
          </div>
          <div className="md:col-span-4 space-y-2 text-sm text-ink-muted">
            <p className="font-semibold text-ink mb-3">Visit & Contact</p>
            <p>Ridge Crest Estate Road, Nilgiri Hills, Tamil Nadu 643001</p>
            <p className="tabular-nums">+91 94430 00108 · stays@hillnestresort.com</p>
            <p>12pm to 11am</p>
          </div>
        </div>
        <div className="border-t border-hairline">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-ink-muted">
            <p>© {new Date().getFullYear()} Hill Nest Resort. All rights reserved.</p>
            <Link to="/admin/login" className="hover:text-ink underline underline-offset-4 transition-colors">
              Owner Portal
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
