import React from 'react';
import { motion } from 'motion/react';
import { useFindora } from '../context/FindoraContext';
import { TopHeader } from '../components/TopHeader';
import { ResilientImage } from '../components/ResilientImage';

export const AIMatchResultsScreen: React.FC = () => {
  const {
    matches,
    selectedMatchId,
    selectMatch,
    navigate,
    runAiRescan,
    isProcessingAi,
    isLoadingData,
    aiError,
    clearAiError,
  } = useFindora();

  const activeMatch =
    matches.find((m) => m.id === selectedMatchId) || matches[0];

  const badgeLabel = !activeMatch
    ? 'NO ACTIVE MATCHES'
    : activeMatch.isDemo
    ? 'DEMONSTRATION DATA'
    : activeMatch.isAiConfirmed
    ? 'LIVE AI CORRELATION'
    : 'BASELINE CORRELATION';

  return (
    <div className="min-h-screen studio-atmosphere-top flex flex-col justify-between">
      <TopHeader
        backLabel="SELECTION"
        backRoute="selection"
        rightBadge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-secondary-container/75 border border-electric-cyan/50 font-mono text-label-md text-light-on-secondary-container uppercase tracking-wider whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-electric-cyan" />
            <span>{badgeLabel}</span>
          </span>
        }
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-lg space-y-gutter-md">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-light-secondary-container/60 font-mono text-label-md text-light-on-secondary-container uppercase tracking-widest mb-2">
              <span>RANKED BY RELEVANCE // CORRELATION ENGINE</span>
            </span>
            <h1 className="font-headline text-display-md-mobile md:text-headline-lg text-light-on-surface uppercase tracking-tight">
              AI MATCH DISCOVERY
            </h1>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={runAiRescan}
              disabled={isProcessingAi}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest/85 hover:border-electric-cyan disabled:opacity-60 font-mono text-label-md text-light-on-surface uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px] text-light-secondary">
                radar
              </span>
              <span>{isProcessingAi ? 'SCANNING...' : 'RUN AI RE-SCAN'}</span>
            </button>
            {activeMatch && (
              <>
                <button
                  type="button"
                  onClick={() => navigate('match-details', activeMatch.id)}
                  className="px-4 py-2.5 rounded-md border border-light-outline-variant bg-light-surface-container-lowest/85 hover:border-electric-cyan font-mono text-label-md text-light-on-surface uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  VIEW MATCH DETAILS
                </button>
                <button
                  type="button"
                  onClick={() => navigate('verification', activeMatch.id)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-midnight-navy hover:bg-light-primary text-light-on-primary font-mono text-label-md uppercase tracking-widest shadow-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>START OWNERSHIP VERIFICATION</span>
                  <span className="material-symbols-outlined text-[16px]">verified_user</span>
                </button>
              </>
            )}
          </div>
        </div>

        {aiError && (
          <div className="p-3.5 rounded-md bg-light-error-container border border-light-error/30 text-light-on-error-container flex items-center justify-between gap-3">
            <span className="font-mono text-body-sm">{aiError}</span>
            <button
              type="button"
              onClick={clearAiError}
              className="font-mono text-label-sm uppercase underline shrink-0 cursor-pointer"
            >
              DISMISS
            </button>
          </div>
        )}

        {isLoadingData && matches.length === 0 ? (
          <div className="rounded-lg bg-light-surface-container-lowest/85 border border-light-outline-variant/70 p-gutter-lg text-center font-mono text-label-md text-light-on-surface-variant uppercase">
            LOADING MATCH REGISTRY...
          </div>
        ) : matches.length === 0 ? (
          <div className="rounded-lg bg-light-surface-container-lowest/85 backdrop-blur-2xl border border-light-outline-variant/70 p-gutter-lg glass-panel text-center space-y-4">
            <p className="font-mono text-label-md text-light-on-surface uppercase">
              NO MATCH CANDIDATES DISCOVERED YET
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-lg mx-auto">
              Submit a lost or found item report to trigger automated cross-matching against the SQLite item registry.
            </p>
            <div className="flex justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate('lost-report')}
                className="px-4 py-2.5 rounded-md bg-midnight-navy text-light-on-primary font-mono text-label-md uppercase tracking-wider cursor-pointer"
              >
                REPORT LOST ITEM
              </button>
              <button
                type="button"
                onClick={() => navigate('found-report')}
                className="px-4 py-2.5 rounded-md border border-light-outline-variant font-mono text-label-md text-light-on-surface uppercase tracking-wider cursor-pointer"
              >
                REPORT FOUND ITEM
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {matches.map((m, idx) => {
              const active = activeMatch?.id === m.id;
              return (
                <motion.article
                  key={m.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.06 }}
                  onClick={() => selectMatch(m.id)}
                  className={`cursor-pointer rounded-lg bg-light-surface-container-lowest/85 backdrop-blur-2xl border p-gutter-md glass-panel grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-center transition-all ${
                    active
                      ? 'border-electric-cyan ring-1 ring-electric-cyan/50'
                      : 'border-light-outline-variant/70 hover:border-electric-cyan/60'
                  }`}
                >
                  <div className="lg:col-span-5 grid grid-cols-2 gap-2.5">
                    <div>
                      <span className="block font-mono text-body-sm text-light-on-surface-variant uppercase mb-1">
                        LOST PHOTO
                      </span>
                      <div className="h-32 rounded-md overflow-hidden bg-light-surface-container-low border border-light-outline-variant/50">
                        <ResilientImage
                          src={m.lostImg}
                          alt={`Lost ${m.title}`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </div>
                    <div>
                      <span className="block font-mono text-body-sm text-light-secondary uppercase mb-1">
                        FOUND PHOTO
                      </span>
                      <div className="h-32 rounded-md overflow-hidden bg-light-surface-container-low border border-electric-cyan/50">
                        <ResilientImage
                          src={m.foundImg}
                          alt={`Found ${m.title}`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-4 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-label-md text-light-secondary uppercase">
                        {m.rank}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-mono text-label-md tabular-nums">
                        {m.confidence} CONFIDENCE
                      </span>
                      {m.isDemo && (
                        <span className="px-2 py-0.5 rounded-full bg-light-surface-container-high font-mono text-[10px] text-light-on-surface-variant uppercase">
                          DEMO
                        </span>
                      )}
                    </div>
                    <h2 className="font-headline text-title-lg text-light-on-surface uppercase">
                      {m.title}
                    </h2>
                    <div className="grid grid-cols-2 gap-2 font-mono text-body-sm text-light-on-surface-variant tabular-nums">
                      <span>
                        VISUAL: <strong className="text-light-on-surface">{m.visualSim}</strong>
                      </span>
                      <span>
                        DESCRIPTION:{' '}
                        <strong className="text-light-on-surface">{m.descSim}</strong>
                      </span>
                      <span className="col-span-2">
                        PROXIMITY:{' '}
                        <strong className="text-light-on-surface">{m.proximity}</strong>
                      </span>
                      <span className="col-span-2">
                        TIME: <strong className="text-light-on-surface">{m.timeCompat}</strong>
                      </span>
                    </div>
                  </div>

                  <div
                    className="lg:col-span-3 flex flex-col gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => navigate('match-details', m.id)}
                      className="w-full text-center px-4 py-2.5 rounded-md border border-light-outline-variant hover:border-electric-cyan font-mono text-label-md text-light-on-surface uppercase tracking-wider transition-colors whitespace-nowrap cursor-pointer"
                    >
                      VIEW MATCH DETAILS
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('verification', m.id)}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-md bg-midnight-navy hover:bg-light-primary text-light-on-primary font-mono text-label-md uppercase tracking-wider transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <span>VERIFY OWNERSHIP</span>
                      <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
                    </button>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
      </main>

      <footer className="w-full max-w-7xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-sm border-t border-light-outline-variant/50 flex items-center justify-between">
        <span className="font-mono text-body-sm text-light-on-surface-variant uppercase">
          FINDORA AI // MATCH DISCOVERY RESULTS
        </span>
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="font-mono text-body-sm text-light-secondary uppercase hover:underline cursor-pointer"
        >
          USER DASHBOARD
        </button>
      </footer>
    </div>
  );
};
