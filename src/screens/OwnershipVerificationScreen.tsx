import React, { useState } from 'react';
import { motion } from 'motion/react';
import { useFindora } from '../context/FindoraContext';
import { TopHeader } from '../components/TopHeader';

export const OwnershipVerificationScreen: React.FC = () => {
  const {
    matches,
    selectedMatchId,
    navigate,
    verifyOwnership,
    isProcessingAi,
    aiError,
    clearAiError,
    isAuthenticated,
    openAuthModal,
  } = useFindora();

  const match = matches.find((m) => m.id === selectedMatchId) || matches[0];

  const [q1, setQ1] = useState('');
  const [q2, setQ2] = useState('');
  const [q3, setQ3] = useState('');
  const [q4, setQ4] = useState('');
  const [challengeNote, setChallengeNote] = useState<string | null>(null);

  if (!match) {
    return (
      <div className="min-h-screen studio-atmosphere-top flex flex-col justify-between">
        <TopHeader backLabel="AI MATCHES" backRoute="ai-matches" />
        <main className="flex-1 w-full max-w-4xl mx-auto px-gutter-md py-gutter-lg flex items-center justify-center">
          <div className="rounded-lg bg-light-surface-container-lowest/85 border border-light-outline-variant/70 p-gutter-lg glass-panel text-center space-y-3">
            <p className="font-mono text-label-md text-light-on-surface uppercase">
              SELECT A MATCH BEFORE STARTING OWNERSHIP VERIFICATION
            </p>
            <button
              type="button"
              onClick={() => navigate('ai-matches')}
              className="px-5 py-2.5 rounded-md bg-midnight-navy text-light-on-primary font-mono text-label-md uppercase cursor-pointer"
            >
              VIEW MATCHES
            </button>
          </div>
        </main>
      </div>
    );
  }

  const answeredCount = [q1, q2, q3, q4].filter((v) => v.trim().length > 0).length;
  const progress = Math.round((answeredCount / 4) * 100);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      openAuthModal();
      return;
    }
    setChallengeNote(null);
    clearAiError();

    try {
      const result = await verifyOwnership(match.id, {
        q1: q1.trim(),
        q2: q2.trim(),
        q3: q3.trim(),
        q4: q4.trim(),
      });
      if (result.verified) {
        navigate('recovery', match.id);
      } else {
        setChallengeNote(
          `Score ${result.score}%: ${result.feedback} Please refine your identifying evidence and resubmit.`
        );
      }
    } catch {
      // Error surfaced via aiError banner
    }
  };

  return (
    <div className="min-h-screen studio-atmosphere-top flex flex-col justify-between">
      <TopHeader
        backLabel="MATCH DETAILS"
        backRoute="match-details"
        rightBadge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-secondary-container/70 border border-electric-cyan/50 font-mono text-label-md text-light-on-secondary-container uppercase tracking-wider whitespace-nowrap">
            <span className="material-symbols-outlined text-[14px]">lock</span>
            <span>ENCRYPTED VERIFICATION</span>
          </span>
        }
      />

      <main className="flex-1 w-full max-w-4xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-lg space-y-4">
        <div>
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-light-secondary-container/60 font-mono text-label-md text-light-on-secondary-container uppercase tracking-widest mb-2">
            <span>
              OWNERSHIP CHALLENGE // {match.id} ({match.title})
            </span>
          </span>
          <h1 className="font-headline text-display-md-mobile md:text-headline-lg text-light-on-surface uppercase tracking-tight">
            OWNERSHIP VERIFICATION
          </h1>
        </div>

        {!isAuthenticated && (
          <div className="p-3.5 rounded-md bg-light-secondary-container/45 border border-electric-cyan/50 flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-body-sm text-light-on-surface">
              Sign in to submit private ownership answers and unlock recovery handoff.
            </span>
            <button
              type="button"
              onClick={openAuthModal}
              className="px-4 py-1.5 rounded-md bg-midnight-navy text-light-on-primary font-mono text-label-md uppercase tracking-wider cursor-pointer"
            >
              SIGN IN / REGISTER
            </button>
          </div>
        )}

        <motion.form
          onSubmit={handleVerify}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-lg bg-light-surface-container-lowest/85 backdrop-blur-2xl border border-light-outline-variant/70 p-gutter-lg glass-panel space-y-4"
        >
          <div className="p-3.5 rounded-md bg-light-surface-container-low border border-light-outline-variant/60 space-y-2">
            <div className="flex items-center justify-between font-mono text-label-md tabular-nums">
              <span className="text-light-on-surface uppercase">
                VERIFICATION PROGRESS ({answeredCount}/4)
              </span>
              <span className="text-light-secondary">{progress}% COMPLETE</span>
            </div>
            <div className="h-2 rounded-full bg-light-surface-container-high overflow-hidden">
              <div
                className="h-full rounded-full bg-electric-cyan transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="font-mono text-body-sm text-light-on-surface-variant">
              ZERO-EXPOSURE GUARANTEE: Private ownership answers are evaluated server-side and never exposed to other users.
            </p>
          </div>

          {aiError && (
            <div className="p-3 rounded-md bg-light-error-container text-light-on-error-container font-mono text-body-sm">
              {aiError}
            </div>
          )}

          {challengeNote && (
            <div className="p-3 rounded-md bg-light-tertiary-container text-light-on-tertiary-container font-mono text-body-sm">
              {challengeNote}
            </div>
          )}

          <div>
            <label className="block font-mono text-label-md text-light-on-surface uppercase mb-1.5">
              01 // WHAT ARE THE UNIQUE CHARACTERISTICS OF YOUR ITEM? *
            </label>
            <input
              type="text"
              required
              value={q1}
              onChange={(e) => setQ1(e.target.value)}
              placeholder='e.g. Caseback engraving, custom sticker, initials...'
              className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:ring-1 focus:ring-electric-cyan focus:outline-none font-body text-body-md text-light-on-surface"
            />
          </div>

          <div>
            <label className="block font-mono text-label-md text-light-on-surface uppercase mb-1.5">
              02 // ARE THERE IDENTIFYING MARKS OR SCRATCHES? *
            </label>
            <input
              type="text"
              required
              value={q2}
              onChange={(e) => setQ2(e.target.value)}
              placeholder="e.g. Micro-scratches on lower clasp or hinge..."
              className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:ring-1 focus:ring-electric-cyan focus:outline-none font-body text-body-md text-light-on-surface"
            />
          </div>

          <div>
            <label className="block font-mono text-label-md text-light-on-surface uppercase mb-1.5">
              03 // WHAT ACCESSORIES WERE ASSOCIATED WITH IT? *
            </label>
            <input
              type="text"
              required
              value={q3}
              onChange={(e) => setQ3(e.target.value)}
              placeholder="e.g. Travel pouch, braided USB-C cable, spare link..."
              className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:ring-1 focus:ring-electric-cyan focus:outline-none font-body text-body-md text-light-on-surface"
            />
          </div>

          <div>
            <label className="block font-mono text-label-md text-light-on-surface uppercase mb-1.5">
              04 // CAN YOU PROVIDE ADDITIONAL OWNERSHIP EVIDENCE? *
            </label>
            <input
              type="text"
              required
              value={q4}
              onChange={(e) => setQ4(e.target.value)}
              placeholder="e.g. Serial number suffix, purchase receipt ID, paired device name..."
              className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:ring-1 focus:ring-electric-cyan focus:outline-none font-body text-body-md text-light-on-surface"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-2">
            <button
              type="button"
              onClick={() => navigate('match-details', match.id)}
              className="px-4 py-2.5 rounded-md border border-light-outline-variant font-mono text-label-md text-light-on-surface-variant uppercase tracking-wider hover:bg-light-surface-container-low transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              BACK TO DETAILS
            </button>
            <button
              type="submit"
              disabled={isProcessingAi}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-midnight-navy hover:bg-light-primary disabled:opacity-60 text-light-on-primary font-mono text-label-md uppercase tracking-widest shadow-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>
                {isProcessingAi
                  ? 'VERIFYING OWNERSHIP...'
                  : 'SUBMIT VERIFICATION & PROCEED'}
              </span>
              <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </button>
          </div>
        </motion.form>
      </main>

      <footer className="w-full max-w-7xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-sm border-t border-light-outline-variant/50 flex items-center justify-between">
        <span className="font-mono text-body-sm text-light-on-surface-variant uppercase">
          FINDORA AI // PRIVATE VERIFICATION
        </span>
        <button
          type="button"
          onClick={() => navigate('recovery', match.id)}
          className="font-mono text-body-sm text-light-secondary uppercase hover:underline cursor-pointer"
        >
          RECOVERY STATUS
        </button>
      </footer>
    </div>
  );
};
