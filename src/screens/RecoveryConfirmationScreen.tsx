import React, { useState } from 'react';
import { motion } from 'motion/react';
import { useFindora } from '../context/FindoraContext';
import { TopHeader } from '../components/TopHeader';

export const RecoveryConfirmationScreen: React.FC = () => {
  const {
    matches,
    selectedMatchId,
    confirmHandover,
    navigate,
    isAuthenticated,
    openAuthModal,
  } = useFindora();

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const match = matches.find((m) => m.id === selectedMatchId) || matches[0];

  if (!match) {
    return (
      <div className="min-h-screen studio-atmosphere-top flex flex-col justify-between">
        <TopHeader backLabel="DASHBOARD" backRoute="dashboard" />
        <main className="flex-1 w-full max-w-4xl mx-auto px-gutter-md py-gutter-lg flex items-center justify-center">
          <div className="rounded-lg bg-light-surface-container-lowest/85 border border-light-outline-variant/70 p-gutter-lg glass-panel text-center space-y-3">
            <p className="font-mono text-label-md text-light-on-surface uppercase">
              NO VERIFIED MATCH SELECTED FOR RECOVERY
            </p>
            <button
              type="button"
              onClick={() => navigate('ai-matches')}
              className="px-5 py-2.5 rounded-md bg-midnight-navy text-light-on-primary font-mono text-label-md uppercase cursor-pointer"
            >
              VIEW AI MATCHES
            </button>
          </div>
        </main>
      </div>
    );
  }

  const handoverConfirmed = match.verificationStatus === 'RECOVERED';
  const isVerified = match.verificationStatus === 'VERIFIED' || handoverConfirmed;
  const scoreDisplay =
    match.verificationScore !== undefined ? `${match.verificationScore}%` : 'PENDING';

  const handleConfirm = async () => {
    if (!isAuthenticated) {
      openAuthModal();
      return;
    }
    setErrorMsg('');
    setSubmitting(true);
    try {
      await confirmHandover(match.id);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to confirm handover.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen studio-atmosphere-top flex flex-col justify-between">
      <TopHeader
        backLabel="VERIFICATION"
        backRoute="verification"
        rightBadge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-secondary-container/75 border border-electric-cyan/60 font-mono text-label-md text-light-on-secondary-container uppercase tracking-wider whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-electric-cyan" />
            <span>
              {handoverConfirmed
                ? 'ITEM RECOVERED'
                : isVerified
                ? 'HANDOFF AUTHORIZED'
                : 'VERIFICATION REQUIRED'}
            </span>
          </span>
        }
      />

      <main className="flex-1 w-full max-w-4xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-lg">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-lg bg-light-surface-container-lowest/85 backdrop-blur-2xl border border-electric-cyan/60 p-gutter-lg glass-panel space-y-gutter-md"
        >
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-light-secondary-container flex items-center justify-center text-light-secondary shrink-0">
              <span className="material-symbols-outlined text-[26px]">
                {handoverConfirmed ? 'task_alt' : isVerified ? 'verified_user' : 'lock'}
              </span>
            </div>
            <div>
              <span className="font-mono text-label-md text-light-secondary uppercase tracking-widest tabular-nums">
                {handoverConfirmed
                  ? 'CASE CLOSED // SUCCESSFUL RECOVERY'
                  : isVerified
                  ? `OWNERSHIP VERIFIED // ${scoreDisplay} SCORE`
                  : 'OWNERSHIP VERIFICATION PENDING'}
              </span>
              <h1 className="font-headline text-display-md-mobile md:text-headline-lg text-light-on-surface uppercase tracking-tight">
                {handoverConfirmed
                  ? 'ITEM SUCCESSFULLY RETURNED HOME'
                  : 'RECOVERY & HANDOVER COORDINATION'}
              </h1>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-md bg-light-error-container text-light-on-error-container font-mono text-body-sm">
              {errorMsg}
            </div>
          )}

          {match.verificationFeedback && (
            <div className="p-3 rounded-md bg-light-secondary-container/35 border border-electric-cyan/40 font-body text-body-sm text-light-on-surface">
              <span className="font-mono text-label-sm uppercase text-light-secondary mr-2">
                VERIFICATION ASSESSMENT:
              </span>
              {match.verificationFeedback}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
            <div className="p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant/60">
              <span className="font-mono text-body-sm text-light-on-surface-variant uppercase block">
                ITEM UNDER RECOVERY
              </span>
              <span className="font-headline text-title-md text-light-on-surface uppercase">
                {match.title}
              </span>
            </div>
            <div className="p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant/60">
              <span className="font-mono text-body-sm text-light-on-surface-variant uppercase block">
                RECOVERY STATUS
              </span>
              <span className="font-mono text-label-md text-light-secondary uppercase">
                {handoverConfirmed
                  ? 'RECOVERED BY OWNER'
                  : isVerified
                  ? 'READY FOR PICKUP'
                  : 'AWAITING VERIFICATION'}
              </span>
            </div>
            <div className="p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant/60">
              <span className="font-mono text-body-sm text-light-on-surface-variant uppercase block">
                HANDOFF CODE
              </span>
              <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                {match.handoffCode}
              </span>
            </div>
          </div>

          <div className="p-gutter-md rounded-md bg-light-surface-container-low border border-light-outline-variant/70 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-label-md text-light-on-surface uppercase">
                SECURE CONTACT COORDINATION
              </span>
              <span className="font-mono text-body-sm text-light-secondary">
                PRIVACY RELAY ACTIVE
              </span>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Pickup Point: <strong>{match.pickupPoint}</strong>.{' '}
              {isVerified
                ? `Present handoff code ${match.handoffCode} to complete custody release. Personal contact details remain masked.`
                : 'Complete the 4-question private ownership verification to unlock your release handoff code.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-2">
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="px-5 py-2.5 rounded-md border border-light-outline-variant font-mono text-label-md text-light-on-surface uppercase tracking-wider hover:bg-light-surface-container-low transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              GO TO USER DASHBOARD
            </button>

            {handoverConfirmed ? (
              <button
                type="button"
                onClick={() => navigate('landing')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-midnight-navy hover:bg-light-primary text-light-on-primary font-mono text-label-md uppercase tracking-widest shadow-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>RETURN TO FINDORA HOME</span>
                <span className="material-symbols-outlined text-[16px]">home</span>
              </button>
            ) : isVerified ? (
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirm}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-midnight-navy hover:bg-light-primary disabled:opacity-60 text-light-on-primary font-mono text-label-md uppercase tracking-widest shadow-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>
                  {submitting ? 'CONFIRMING HANDOVER...' : 'CONFIRM ITEM HANDOVER'}
                </span>
                <span className="material-symbols-outlined text-[16px]">check_circle</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('verification', match.id)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-midnight-navy hover:bg-light-primary text-light-on-primary font-mono text-label-md uppercase tracking-widest shadow-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>COMPLETE VERIFICATION FIRST</span>
                <span className="material-symbols-outlined text-[16px]">verified_user</span>
              </button>
            )}
          </div>
        </motion.div>
      </main>

      <footer className="w-full max-w-7xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-sm border-t border-light-outline-variant/50 flex items-center justify-between">
        <span className="font-mono text-body-sm text-light-on-surface-variant uppercase">
          FINDORA AI // RECOVERY &amp; HANDOVER
        </span>
        <button
          type="button"
          onClick={() => navigate('notifications')}
          className="font-mono text-body-sm text-light-secondary uppercase hover:underline cursor-pointer"
        >
          NOTIFICATIONS
        </button>
      </footer>
    </div>
  );
};
