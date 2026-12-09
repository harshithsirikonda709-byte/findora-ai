import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { DashboardCategory } from '../types/findora';
import { useFindora } from '../context/FindoraContext';
import { TopHeader } from '../components/TopHeader';
import { ResilientImage } from '../components/ResilientImage';

const TABS: DashboardCategory[] = [
  'ACTIVE INVESTIGATIONS',
  'MY LOST ITEMS',
  'MY FOUND ITEMS',
  'POTENTIAL MATCHES',
  'VERIFICATION REQUESTS',
  'RECOVERY HISTORY',
  'PROFILE SETTINGS',
];

export const UserDashboardScreen: React.FC = () => {
  const {
    dashboardItems,
    notifications,
    profile,
    updateProfile,
    deleteLostItem,
    navigate,
    isAuthenticated,
    openAuthModal,
    loginDemo,
    isLoadingData,
  } = useFindora();

  const [activeTab, setActiveTab] = useState<DashboardCategory>(
    'ACTIVE INVESTIGATIONS'
  );
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [contactMode, setContactMode] = useState(profile.contactMode);
  const [savedNotice, setSavedNotice] = useState(false);
  const [profileError, setProfileError] = useState('');

  useEffect(() => {
    setDisplayName(profile.displayName);
    setContactMode(profile.contactMode);
  }, [profile]);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const visibleItems =
    activeTab === 'ACTIVE INVESTIGATIONS'
      ? dashboardItems
      : dashboardItems.filter((i) => i.category === activeTab);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    try {
      await updateProfile({ displayName: displayName.trim(), contactMode });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : 'Unable to save profile.'
      );
    }
  };

  return (
    <div className="min-h-screen studio-atmosphere-top flex flex-col justify-between">
      <TopHeader
        backLabel="LANDING"
        backRoute="landing"
        rightBadge={
          <button
            type="button"
            onClick={() => navigate('notifications')}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-secondary-container/70 border border-electric-cyan/50 font-mono text-label-md text-light-on-secondary-container uppercase tracking-wider tabular-nums whitespace-nowrap cursor-pointer"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-electric-cyan" />
            <span>{unreadCount} ALERTS</span>
          </button>
        }
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-lg space-y-gutter-md">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-light-secondary-container/60 font-mono text-label-md text-light-on-secondary-container uppercase tracking-widest mb-2">
              <span>
                INVESTIGATION COMMAND CENTER
                {profile.isDemo ? ' // DEMO ACCOUNT' : ''}
              </span>
            </span>
            <h1 className="font-headline text-display-md-mobile md:text-headline-lg text-light-on-surface uppercase tracking-tight">
              USER DASHBOARD
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigate('lost-report')}
              className="px-4 py-2.5 rounded-md bg-midnight-navy hover:bg-light-primary text-light-on-primary font-mono text-label-md uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              REPORT LOST ITEM
            </button>
            <button
              type="button"
              onClick={() => navigate('found-report')}
              className="px-4 py-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant hover:border-electric-cyan font-mono text-label-md text-light-on-surface uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              REPORT FOUND ITEM
            </button>
          </div>
        </div>

        {!isAuthenticated ? (
          <div className="rounded-lg bg-light-surface-container-lowest/85 backdrop-blur-2xl border border-electric-cyan/60 p-gutter-lg glass-panel text-center space-y-4">
            <h2 className="font-headline text-title-lg text-light-on-surface uppercase">
              SIGN IN TO ACCESS YOUR INVESTIGATIONS
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-lg mx-auto">
              Your lost reports, found logs, verification challenges, and recovery history are stored securely in SQLite per account.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={openAuthModal}
                className="px-5 py-2.5 rounded-md bg-midnight-navy hover:bg-light-primary text-light-on-primary font-mono text-label-md uppercase tracking-wider cursor-pointer"
              >
                SIGN IN / REGISTER
              </button>
              <button
                type="button"
                onClick={loginDemo}
                className="px-5 py-2.5 rounded-md border border-electric-cyan bg-light-secondary-container/40 hover:bg-light-secondary-container/70 text-light-on-secondary-container font-mono text-label-md uppercase tracking-wider cursor-pointer"
              >
                TRY DEMO ACCOUNT
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Section Tabs */}
            <div className="flex flex-wrap gap-2">
              {TABS.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`px-3.5 py-1.5 rounded-full font-mono text-label-md uppercase tracking-wider border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === tab
                      ? 'bg-midnight-navy text-light-on-primary border-midnight-navy'
                      : 'bg-light-surface-container-lowest/80 text-light-on-surface-variant border-light-outline-variant hover:border-electric-cyan'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {activeTab === 'PROFILE SETTINGS' ? (
              <form
                onSubmit={handleSaveProfile}
                className="rounded-lg bg-light-surface-container-lowest/85 backdrop-blur-2xl border border-light-outline-variant/70 p-gutter-lg glass-panel max-w-xl space-y-4"
              >
                <h2 className="font-headline text-title-lg text-light-on-surface uppercase">
                  PROFILE &amp; PRIVACY SETTINGS
                </h2>
                {profile.email && (
                  <p className="font-mono text-body-sm text-light-on-surface-variant">
                    ACCOUNT EMAIL: {profile.email}
                  </p>
                )}
                {profileError && (
                  <div className="p-2.5 rounded-md bg-light-error-container text-light-on-error-container font-mono text-body-sm">
                    {profileError}
                  </div>
                )}
                <div>
                  <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1">
                    DISPLAY NAME
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md text-light-on-surface"
                  />
                </div>
                <div>
                  <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1">
                    CONTACT PREFERENCE
                  </label>
                  <select
                    value={contactMode}
                    onChange={(e) => setContactMode(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md text-light-on-surface"
                  >
                    <option>Encrypted In-App Relay</option>
                    <option>Email Alert + Masked Relay</option>
                    <option>SMS Priority Alert</option>
                  </select>
                </div>
                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-md bg-midnight-navy hover:bg-light-primary text-light-on-primary font-mono text-label-md uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    SAVE PREFERENCES
                  </button>
                  {savedNotice && (
                    <span className="font-mono text-body-sm text-light-secondary uppercase">
                      SAVED TO DATABASE
                    </span>
                  )}
                </div>
              </form>
            ) : isLoadingData && visibleItems.length === 0 ? (
              <div className="rounded-lg bg-light-surface-container-lowest/85 border border-light-outline-variant/70 p-gutter-lg text-center font-mono text-label-md text-light-on-surface-variant uppercase">
                SYNCING DASHBOARD RECORDS...
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="rounded-lg bg-light-surface-container-lowest/85 backdrop-blur-2xl border border-light-outline-variant/70 p-gutter-lg glass-panel text-center space-y-3">
                <p className="font-mono text-label-md text-light-on-surface-variant uppercase">
                  NO RECORDS IN {activeTab}
                </p>
                <button
                  type="button"
                  onClick={() => navigate('lost-report')}
                  className="px-4 py-2 rounded-md bg-midnight-navy text-light-on-primary font-mono text-label-md uppercase tracking-wider cursor-pointer"
                >
                  REPORT LOST ITEM
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {visibleItems.map((item, idx) => (
                  <motion.div
                    key={`${item.id}-${idx}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    className="rounded-lg bg-light-surface-container-lowest/85 backdrop-blur-2xl border border-light-outline-variant/70 p-4 glass-panel flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-4">
                      <ResilientImage
                        src={item.img}
                        alt={item.title}
                        className="w-16 h-16 rounded-md object-cover border border-light-outline-variant/50 shrink-0"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-label-md text-light-secondary tabular-nums">
                            CASE // {item.id}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-light-secondary-container/70 font-mono text-body-sm text-light-on-secondary-container">
                            {item.status}
                          </span>
                          {item.isDemo && (
                            <span className="px-2 py-0.5 rounded-full bg-light-surface-container-high font-mono text-[10px] text-light-on-surface-variant uppercase">
                              DEMO
                            </span>
                          )}
                        </div>
                        <p className="font-headline text-title-md text-light-on-surface uppercase mt-0.5">
                          {item.title}
                        </p>
                        <p className="font-mono text-body-sm text-light-on-surface-variant">
                          {item.location}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {item.category === 'MY LOST ITEMS' && !item.isDemo && (
                        <button
                          type="button"
                          onClick={() => deleteLostItem(item.id)}
                          aria-label={`Delete ${item.title}`}
                          className="px-3 py-2 rounded-md border border-light-outline-variant hover:border-light-error text-light-on-surface-variant hover:text-light-error font-mono text-label-md uppercase cursor-pointer"
                        >
                          DELETE
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => navigate(item.targetRoute, item.matchId)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-midnight-navy hover:bg-light-primary text-light-on-primary font-mono text-label-md uppercase tracking-wider transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <span>{item.cta}</span>
                        <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      <footer className="w-full max-w-7xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-sm border-t border-light-outline-variant/50 flex items-center justify-between">
        <span className="font-mono text-body-sm text-light-on-surface-variant uppercase">
          FINDORA AI // USER DASHBOARD
        </span>
        <button
          type="button"
          onClick={() => navigate('notifications')}
          className="font-mono text-body-sm text-light-secondary uppercase hover:underline cursor-pointer"
        >
          VIEW NOTIFICATIONS
        </button>
      </footer>
    </div>
  );
};
