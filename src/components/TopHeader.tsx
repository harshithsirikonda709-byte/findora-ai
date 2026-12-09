import React, { useState } from 'react';
import { AppRoute } from '../types/findora';
import { useFindora } from '../context/FindoraContext';

interface TopHeaderProps {
  backLabel: string;
  backRoute: AppRoute;
  rightBadge?: React.ReactNode;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  backLabel,
  backRoute,
  rightBadge,
}) => {
  const {
    route,
    navigate,
    notifications,
    isAuthenticated,
    user,
    openAuthModal,
    logout,
  } = useFindora();
  const [mobileOpen, setMobileOpen] = useState(false);
  const unreadCount = notifications.filter((n) => n.unread).length;

  const navItems: Array<{ label: string; to: AppRoute }> = [
    { label: 'SELECTION', to: 'selection' },
    { label: 'REPORT LOST', to: 'lost-report' },
    { label: 'REPORT FOUND', to: 'found-report' },
    { label: 'AI MATCHES', to: 'ai-matches' },
    { label: 'DASHBOARD', to: 'dashboard' },
  ];

  const handleNav = (to: AppRoute) => {
    setMobileOpen(false);
    navigate(to);
  };

  return (
    <header className="relative z-30 w-full max-w-7xl mx-auto px-gutter-md md:px-gutter-xl pt-gutter-md">
      <div className="flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-md shrink-0">
          <button
            type="button"
            onClick={() => handleNav(backRoute)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-surface-container-lowest/85 hover:bg-light-surface-container-lowest border border-light-outline-variant/80 hover:border-electric-cyan font-mono text-label-md text-light-on-surface uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]">arrow_back</span>
            <span>{backLabel}</span>
          </button>
          <button
            type="button"
            onClick={() => handleNav('landing')}
            className="font-mono text-label-md text-light-on-surface uppercase tracking-widest hover:text-light-secondary transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            FINDORA AI
          </button>
        </div>

        <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-gutter-lg">
          {navItems.map((item) => {
            const active = route === item.to;
            return (
              <button
                key={item.to}
                type="button"
                onClick={() => handleNav(item.to)}
                className={`font-mono text-label-md uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'text-light-secondary font-semibold'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => handleNav('notifications')}
            className={`font-mono text-label-md uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
              route === 'notifications'
                ? 'text-light-secondary font-semibold'
                : unreadCount > 0
                ? 'text-light-secondary hover:text-light-on-surface'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            NOTIFICATIONS{unreadCount > 0 ? ` (${unreadCount})` : ''}
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {rightBadge}
          {isAuthenticated && user ? (
            <button
              type="button"
              onClick={logout}
              title={`Signed in as ${user.email} — click to sign out`}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-surface-container-lowest/85 border border-light-outline-variant/80 hover:border-electric-cyan font-mono text-label-md text-light-on-surface uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-electric-cyan" />
              <span>{user.isDemo ? 'DEMO' : user.displayName.split(' ')[0]} // OUT</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={openAuthModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-midnight-navy hover:bg-light-primary text-light-on-primary font-mono text-label-md uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>SIGN IN</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-lowest/85 border border-light-outline-variant/80 hover:border-electric-cyan text-light-on-surface cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">
              {mobileOpen ? 'close' : 'menu'}
            </span>
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile Navigation"
          className="lg:hidden mt-2 p-3 rounded-lg bg-light-surface-container-lowest/95 backdrop-blur-2xl border border-light-outline-variant/80 glass-panel grid grid-cols-2 gap-2"
        >
          {navItems.map((item) => (
            <button
              key={item.to}
              type="button"
              onClick={() => handleNav(item.to)}
              className={`text-left px-3 py-2 rounded-md font-mono text-label-md uppercase tracking-wider cursor-pointer ${
                route === item.to
                  ? 'bg-midnight-navy text-light-on-primary'
                  : 'bg-light-surface-container-low text-light-on-surface'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleNav('notifications')}
            className={`text-left px-3 py-2 rounded-md font-mono text-label-md uppercase tracking-wider tabular-nums cursor-pointer ${
              route === 'notifications'
                ? 'bg-midnight-navy text-light-on-primary'
                : 'bg-light-surface-container-low text-light-secondary'
            }`}
          >
            NOTIFICATIONS{unreadCount > 0 ? ` (${unreadCount})` : ''}
          </button>
        </nav>
      )}
    </header>
  );
};
