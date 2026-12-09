import React, { useState } from 'react';
import { motion } from 'motion/react';
import { useFindora } from '../context/FindoraContext';
import { TopHeader } from '../components/TopHeader';

const FILTER_TABS = [
  'ALL',
  'MATCH ALERT',
  'VERIFICATION REQUEST',
  'INVESTIGATION UPDATE',
  'RECOVERY UPDATE',
];

function formatAlertTime(isoOrText: string): string {
  const parsed = Date.parse(isoOrText);
  if (!Number.isFinite(parsed)) return isoOrText;
  const diffMin = Math.max(0, Math.round((Date.now() - parsed) / 60000));
  if (diffMin < 1) return 'JUST NOW';
  if (diffMin < 60) return `${diffMin} MIN AGO`;
  const hrs = Math.round(diffMin / 60);
  if (hrs < 24) return `${hrs} HR AGO`;
  return isoOrText.slice(0, 10);
}

export const NotificationsScreen: React.FC = () => {
  const {
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    navigate,
    isAuthenticated,
    openAuthModal,
  } = useFindora();
  const [filter, setFilter] = useState('ALL');

  const filtered =
    filter === 'ALL'
      ? notifications
      : notifications.filter((a) => a.type === filter);

  return (
    <div className="min-h-screen studio-atmosphere-top flex flex-col justify-between">
      <TopHeader
        backLabel="DASHBOARD"
        backRoute="dashboard"
        rightBadge={
          isAuthenticated ? (
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="px-3 py-1.5 rounded-full bg-light-surface-container-lowest/85 border border-light-outline-variant/75 hover:border-electric-cyan font-mono text-label-md text-light-on-surface uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              MARK ALL READ
            </button>
          ) : undefined
        }
      />

      <main className="flex-1 w-full max-w-5xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-lg space-y-gutter-md">
        <div>
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-light-secondary-container/60 font-mono text-label-md text-light-on-secondary-container uppercase tracking-widest mb-2">
            <span>REAL-TIME DETECTIVE TELEMETRY</span>
          </span>
          <h1 className="font-headline text-display-md-mobile md:text-headline-lg text-light-on-surface uppercase tracking-tight">
            NOTIFICATIONS &amp; ALERTS
          </h1>
        </div>

        {!isAuthenticated ? (
          <div className="rounded-lg bg-light-surface-container-lowest/85 border border-electric-cyan/60 p-gutter-lg glass-panel text-center space-y-3">
            <p className="font-mono text-label-md text-light-on-surface uppercase">
              SIGN IN TO VIEW YOUR NOTIFICATIONS
            </p>
            <button
              type="button"
              onClick={openAuthModal}
              className="px-5 py-2.5 rounded-md bg-midnight-navy text-light-on-primary font-mono text-label-md uppercase cursor-pointer"
            >
              SIGN IN / REGISTER
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {FILTER_TABS.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`px-3.5 py-1.5 rounded-full font-mono text-label-md uppercase tracking-wider border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filter === tab
                      ? 'bg-midnight-navy text-light-on-primary border-midnight-navy'
                      : 'bg-light-surface-container-lowest/80 text-light-on-surface-variant border-light-outline-variant hover:border-electric-cyan'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {filtered.length === 0 ? (
              <div className="rounded-lg bg-light-surface-container-lowest/85 border border-light-outline-variant/70 p-gutter-lg text-center font-mono text-label-md text-light-on-surface-variant uppercase">
                NO NOTIFICATIONS IN THIS FILTER
              </div>
            ) : (
              <div className="space-y-3">
                {filtered.map((a, idx) => (
                  <motion.article
                    key={a.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    className={`rounded-lg bg-light-surface-container-lowest/85 backdrop-blur-2xl border p-4 glass-panel flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      a.unread ? 'border-electric-cyan' : 'border-light-outline-variant/70'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {a.unread && <span className="w-2 h-2 rounded-full bg-electric-cyan" />}
                        <span className="font-mono text-label-md text-light-secondary uppercase">
                          {a.type}
                        </span>
                        <span className="font-mono text-body-sm text-light-on-surface-variant tabular-nums">
                          • {formatAlertTime(a.time)}
                        </span>
                      </div>
                      <h2 className="font-headline text-title-md text-light-on-surface uppercase">
                        {a.title}
                      </h2>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {a.detail}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={async () => {
                        if (a.unread) {
                          await markNotificationRead(a.id);
                        }
                        navigate(a.targetRoute, a.matchId);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-midnight-navy hover:bg-light-primary text-light-on-primary font-mono text-label-md uppercase tracking-wider shrink-0 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <span>{a.cta}</span>
                      <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
                    </button>
                  </motion.article>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      <footer className="w-full max-w-7xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-sm border-t border-light-outline-variant/50 flex items-center justify-between">
        <span className="font-mono text-body-sm text-light-on-surface-variant uppercase">
          FINDORA AI // NOTIFICATION STREAM
        </span>
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="font-mono text-body-sm text-light-secondary uppercase hover:underline cursor-pointer"
        >
          RETURN TO DASHBOARD
        </button>
      </footer>
    </div>
  );
};
