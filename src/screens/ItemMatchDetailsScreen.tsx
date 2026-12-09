import React from 'react';
import { motion } from 'motion/react';
import { useFindora } from '../context/FindoraContext';
import { TopHeader } from '../components/TopHeader';
import { ResilientImage } from '../components/ResilientImage';

export const ItemMatchDetailsScreen: React.FC = () => {
  const { matches, selectedMatchId, navigate } = useFindora();
  const match = matches.find((m) => m.id === selectedMatchId) || matches[0];

  if (!match) {
    return (
      <div className="min-h-screen studio-atmosphere-top flex flex-col justify-between">
        <TopHeader backLabel="AI MATCHES" backRoute="ai-matches" />
        <main className="flex-1 w-full max-w-4xl mx-auto px-gutter-md py-gutter-lg flex items-center justify-center">
          <div className="rounded-lg bg-light-surface-container-lowest/85 border border-light-outline-variant/70 p-gutter-lg glass-panel text-center space-y-3">
            <p className="font-mono text-label-md text-light-on-surface uppercase">
              NO MATCH SELECTED OR AVAILABLE
            </p>
            <button
              type="button"
              onClick={() => navigate('ai-matches')}
              className="px-5 py-2.5 rounded-md bg-midnight-navy text-light-on-primary font-mono text-label-md uppercase cursor-pointer"
            >
              RETURN TO AI MATCHES
            </button>
          </div>
        </main>
      </div>
    );
  }

  const dossierTag = match.isDemo
    ? 'DEMO DOSSIER'
    : match.isAiConfirmed
    ? 'AI DOSSIER'
    : 'BASELINE DOSSIER';

  return (
    <div className="min-h-screen studio-atmosphere-top flex flex-col justify-between">
      <TopHeader
        backLabel="AI MATCHES"
        backRoute="ai-matches"
        rightBadge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-secondary-container/70 border border-electric-cyan/50 font-mono text-label-md text-light-on-secondary-container uppercase tracking-wider tabular-nums whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-electric-cyan" />
            <span>
              {dossierTag} // {match.id}
            </span>
          </span>
        }
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-lg space-y-gutter-lg">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-light-secondary-container/60 font-mono text-label-md text-light-on-secondary-container uppercase tracking-widest mb-2">
              <span>
                {match.verificationStatus === 'VERIFIED'
                  ? 'OWNERSHIP VERIFIED // READY FOR PICKUP'
                  : match.verificationStatus === 'RECOVERED'
                  ? 'CASE CLOSED // RECOVERED'
                  : 'CORRELATION DOSSIER // VERIFICATION PENDING'}
              </span>
            </span>
            <h1 className="font-headline text-display-md-mobile md:text-headline-lg text-light-on-surface uppercase tracking-tight tabular-nums">
              ITEM MATCH DETAILS — {match.confidence} CONFIDENCE
            </h1>
          </div>

          <button
            type="button"
            onClick={() => navigate('verification', match.id)}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-midnight-navy hover:bg-light-primary text-light-on-primary font-mono text-label-md uppercase tracking-widest shadow-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>START OWNERSHIP VERIFICATION</span>
            <span className="material-symbols-outlined text-[16px]">verified_user</span>
          </button>
        </div>

        {match.explanation && (
          <div className="p-3.5 rounded-md bg-light-secondary-container/35 border border-electric-cyan/40 font-body text-body-sm text-light-on-surface">
            <span className="font-mono text-label-sm uppercase text-light-secondary mr-2">
              {match.isAiConfirmed ? 'GEMINI AI EXPLANATION:' : 'ENGINE ASSESSMENT:'}
            </span>
            {match.explanation}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-lg bg-light-surface-container-lowest/80 backdrop-blur-2xl border border-light-outline-variant/70 p-gutter-md glass-panel"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="font-mono text-label-md text-light-on-surface uppercase tabular-nums">
                LOST ITEM REPORT // {match.lostCaseCode}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-light-surface-container-high font-mono text-body-sm text-light-on-surface">
                CLAIMANT
              </span>
            </div>
            <div className="h-52 rounded-md overflow-hidden bg-light-surface-container-low border border-light-outline-variant/50 mb-3">
              <ResilientImage
                src={match.lostImg}
                alt={`Lost ${match.title} reference`}
                className="w-full h-full object-cover"
              />
            </div>
            <h2 className="font-headline text-title-md text-light-on-surface uppercase">
              {match.title}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              {match.lostSummary}
            </p>
          </motion.section>

          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.08 }}
            className="rounded-lg bg-light-surface-container-lowest/80 backdrop-blur-2xl border border-electric-cyan/70 p-gutter-md glass-panel"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="font-mono text-label-md text-light-secondary uppercase tabular-nums">
                FOUND ITEM LOG // {match.foundCaseCode || match.id}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-light-secondary-container font-mono text-body-sm text-light-on-secondary-container">
                CUSTODY SECURED
              </span>
            </div>
            <div className="h-52 rounded-md overflow-hidden bg-light-surface-container-low border border-light-outline-variant/50 mb-3">
              <ResilientImage
                src={match.foundImg}
                alt={`Found ${match.title} evidence`}
                className="w-full h-full object-cover"
              />
            </div>
            <h2 className="font-headline text-title-md text-light-on-surface uppercase">
              FOUND {match.title}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              {match.foundSummary}
            </p>
          </motion.section>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
          <div className="lg:col-span-7 rounded-lg bg-light-surface-container-lowest/80 backdrop-blur-2xl border border-light-outline-variant/70 p-gutter-lg glass-panel space-y-4">
            <h2 className="font-mono text-label-md text-light-on-surface uppercase tracking-widest">
              SIMILARITY BREAKDOWN
            </h2>
            <div className="space-y-3.5">
              {match.signals.map((s) => (
                <div key={s.label}>
                  <div className="flex items-center justify-between font-mono text-body-sm mb-1 tabular-nums">
                    <span className="text-light-on-surface">{s.label}</span>
                    <span className="text-light-secondary">{s.value}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-light-surface-container-high overflow-hidden">
                    <div
                      className="h-full rounded-full bg-electric-cyan transition-all"
                      style={{ width: `${s.value}%` }}
                    />
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                    {s.note}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-lg bg-light-surface-container-lowest/80 backdrop-blur-2xl border border-light-outline-variant/70 p-gutter-lg glass-panel flex flex-col justify-between gap-4">
            <div>
              <h2 className="font-mono text-label-md text-light-on-surface uppercase tracking-widest mb-3">
                LOCATION &amp; TIME CORRELATION
              </h2>
              <div className="space-y-2.5">
                <div className="p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant/60">
                  <span className="font-mono text-body-sm text-light-secondary uppercase block">
                    SPATIAL VECTOR
                  </span>
                  <span className="font-body text-body-md text-light-on-surface">
                    {match.spatialVector}
                  </span>
                </div>
                <div className="p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant/60">
                  <span className="font-mono text-body-sm text-light-secondary uppercase block">
                    TEMPORAL DELTA
                  </span>
                  <span className="font-body text-body-md text-light-on-surface tabular-nums">
                    {match.temporalDelta}
                  </span>
                </div>
                <div className="p-3 rounded-md bg-light-secondary-container/40 border border-electric-cyan/50">
                  <span className="font-mono text-body-sm text-light-on-secondary-container uppercase block">
                    VERIFICATION STATUS
                  </span>
                  <span className="font-body text-body-md text-light-on-surface">
                    {match.verificationStatus === 'VERIFIED'
                      ? 'Ownership verified — proceed to recovery'
                      : match.verificationStatus === 'RECOVERED'
                      ? 'Item returned to rightful owner'
                      : 'Awaiting private ownership challenge'}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('verification', match.id)}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-midnight-navy hover:bg-light-primary text-light-on-primary font-mono text-label-md uppercase tracking-widest transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>PROCEED TO VERIFICATION</span>
              <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </button>
          </div>
        </div>
      </main>

      <footer className="w-full max-w-7xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-sm border-t border-light-outline-variant/50 flex items-center justify-between">
        <span className="font-mono text-body-sm text-light-on-surface-variant uppercase">
          FINDORA AI // MATCH EVIDENCE DOSSIER
        </span>
        <button
          type="button"
          onClick={() => navigate('ai-matches')}
          className="font-mono text-body-sm text-light-secondary uppercase hover:underline cursor-pointer"
        >
          ALL MATCHES
        </button>
      </footer>
    </div>
  );
};
