'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  TerminalSquare,
  LayoutDashboard,
  Sliders,
  Palette,
  BarChart3,
  Shield,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { apiFetch, clearToken, getToken } from '@/lib/api';
import { NotificationBell } from '@/components/NotificationBell';
import type { UserProfile } from '@/types/portfolio';

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setUser(null);
      return;
    }
    apiFetch<{ user: UserProfile }>('/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => {
        clearToken();
        setUser(null);
      });
  }, [pathname]);

  function handleLogout() {
    clearToken();
    setUser(null);
    router.push('/login');
  }

  const creatorLinks = [
    { href: '/app', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/app/editor', label: 'Editor', icon: Sliders },
    { href: '/app/templates', label: 'Templates', icon: Palette },
    { href: '/app/analytics', label: 'Analytics', icon: BarChart3 },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-shell/75 backdrop-blur-xl">
      <div className="w-full mx-auto flex max-w-[1760px] items-center justify-between px-4 py-3 sm:px-6 lg:px-10 2xl:px-16">
        <Link
          href="/"
          className="flex items-center gap-2 text-base font-semibold tracking-tight text-white"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-ink">
            <TerminalSquare className="h-4 w-4" />
          </span>
          <span className="headline-display text-xl tracking-wide">GitFolio</span>
          <span className="rounded border border-accent/30 bg-accent/10 px-1.5 py-0.5 text-[10px] font-medium text-accent">
            PS01
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-2 md:flex">
          {user &&
            creatorLinks.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition ${
                    active
                      ? 'bg-primary text-primary-ink'
                      : 'text-ink/75 hover:bg-surface-2 hover:text-primary'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          {user?.role === 'ADMIN' && (
            <Link
              href="/admin"
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition ${
                pathname === '/admin'
                  ? 'bg-primary text-primary-ink'
                  : 'text-accent hover:bg-surface'
              }`}
            >
              <Shield className="h-4 w-4" />
              Admin
            </Link>
          )}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <NotificationBell />
              <span className="text-xs text-ink/60">{user.email}</span>
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm text-ink transition hover:border-danger/50 hover:text-danger"
              >
                <LogOut className="h-4 w-4" />
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-lg px-3 py-1.5 text-sm text-ink/80 hover:text-white"
              >
                Login
              </Link>
              <Link
                href="/signup"
                className="btn-lime px-4 py-2"
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
          className="rounded-lg border border-line p-2 text-ink md:hidden"
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {menuOpen && (
        <div className="border-t border-line bg-surface px-4 py-3 md:hidden">
          <div className="flex flex-col gap-2">
            {user ? (
              <>
                {creatorLinks.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className="rounded-lg px-3 py-2 text-sm text-ink hover:bg-shell"
                  >
                    {item.label}
                  </Link>
                ))}
                {user.role === 'ADMIN' && (
                  <Link
                    href="/admin"
                    onClick={() => setMenuOpen(false)}
                    className="rounded-lg px-3 py-2 text-sm text-accent hover:bg-shell"
                  >
                    Admin Console
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-lg px-3 py-2 text-left text-sm text-danger hover:bg-shell"
                >
                  Logout ({user.email})
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm text-ink hover:bg-shell"
                >
                  Login
                </Link>
                <Link
                  href="/signup"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-ink"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
