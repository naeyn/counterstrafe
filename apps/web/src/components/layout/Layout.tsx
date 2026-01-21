import { Outlet, Link, useLocation } from 'react-router-dom';
import { Crosshair, Github } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Layout() {
  const location = useLocation();
  const isLanding = location.pathname === '/';

  return (
    <div className="min-h-screen bg-background texture-noise">
      {/* Premium header with glass effect */}
      <header
        className={cn(
          'fixed top-0 left-0 right-0 z-50 transition-all duration-300',
          isLanding
            ? 'bg-transparent'
            : 'bg-background/70 backdrop-blur-xl border-b border-border-subtle'
        )}
      >
        <div className="max-screen">
          <div className="container flex h-20 items-center justify-between">
            {/* Logo */}
            <Link
              to="/"
              className="group flex items-center gap-3 text-foreground transition-colors duration-200"
            >
              <div className="relative">
                <Crosshair className="h-6 w-6 text-primary transition-transform duration-300 group-hover:rotate-90" />
                {/* Tactical accent glow */}
                <div className="absolute -inset-1 bg-primary/20 rounded-full blur-sm opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
              <span className="text-lg font-semibold tracking-tight">
                CS2 Analyzer
              </span>
            </Link>

            {/* Navigation */}
            <nav className="flex items-center gap-8">
              <NavLink to="/demos" active={location.pathname === '/demos'}>
                Demos
              </NavLink>
              <a
                href="https://github.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted-foreground hover:text-foreground transition-colors duration-200"
                aria-label="GitHub"
              >
                <Github className="h-5 w-5" />
              </a>
            </nav>
          </div>
        </div>
      </header>

      {/* Main content with top padding for fixed header */}
      <main className="pt-20">
        <Outlet />
      </main>

      {/* Minimal footer */}
      <footer className="border-t border-border-subtle py-8 mt-20">
        <div className="container">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
            <p className="font-medium">CS2 Demo Analyzer</p>
            <p>Built for the Counter-Strike community</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function NavLink({
  to,
  active,
  children,
}: {
  to: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      to={to}
      className={cn(
        'link-underline text-sm font-medium transition-colors duration-200 pb-1',
        active
          ? 'text-foreground'
          : 'text-muted-foreground hover:text-foreground'
      )}
    >
      {children}
    </Link>
  );
}
