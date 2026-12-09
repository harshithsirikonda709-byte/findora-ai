import React, { useState } from 'react';
import { motion } from 'motion/react';
import { useFindora } from '../context/FindoraContext';

export const AuthModal: React.FC = () => {
  const { authModalOpen, closeAuthModal, login, register, loginDemo } = useFindora();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [contactMode, setContactMode] = useState('Encrypted In-App Relay');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!authModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await register({
          email: email.trim(),
          password,
          displayName: displayName.trim(),
          contactMode,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async () => {
    setError('');
    setSubmitting(true);
    try {
      await loginDemo();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-gutter-md bg-midnight-navy/30 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="findora-auth-title"
    >
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="w-full max-w-md rounded-lg bg-light-surface-container-lowest/95 backdrop-blur-2xl border border-electric-cyan/60 p-gutter-lg glass-panel space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-light-secondary-container/70 font-mono text-label-md text-light-on-secondary-container uppercase tracking-wider">
            <span className="w-1.5 h-1.5 rounded-full bg-electric-cyan" />
            <span>FINDORA // OPERATOR ACCESS</span>
          </span>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Close authentication modal"
            className="p-1.5 rounded-full hover:bg-light-surface-container-high text-light-on-surface-variant cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div>
          <h2
            id="findora-auth-title"
            className="font-headline text-headline-lg text-light-on-surface uppercase tracking-tight"
          >
            {mode === 'login' ? 'SIGN IN TO FINDORA' : 'CREATE INVESTIGATOR ACCOUNT'}
          </h2>
          <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
            Reports, private ownership challenges, and recovery handoffs are secured per user account.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`py-2 rounded-md font-mono text-label-md uppercase tracking-wider border cursor-pointer ${
              mode === 'login'
                ? 'bg-midnight-navy text-light-on-primary border-midnight-navy'
                : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant'
            }`}
          >
            SIGN IN
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`py-2 rounded-md font-mono text-label-md uppercase tracking-wider border cursor-pointer ${
              mode === 'register'
                ? 'bg-midnight-navy text-light-on-primary border-midnight-navy'
                : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant'
            }`}
          >
            REGISTER
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-md bg-light-error-container text-light-on-error-container font-mono text-body-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'register' && (
            <div>
              <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1">
                DISPLAY NAME *
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Alex Mercer"
                className="w-full px-3.5 py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md"
              />
            </div>
          )}

          <div>
            <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1">
              EMAIL ADDRESS *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="operator@findora.ai"
              className="w-full px-3.5 py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md"
            />
          </div>

          <div>
            <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1">
              PASSWORD {mode === 'register' ? '(MIN 8 CHARS)' : ''} *
            </label>
            <input
              type="password"
              required
              minLength={mode === 'register' ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1">
                CONTACT RELAY PREFERENCE
              </label>
              <select
                value={contactMode}
                onChange={(e) => setContactMode(e.target.value)}
                className="w-full px-3.5 py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md"
              >
                <option>Encrypted In-App Relay</option>
                <option>Email Alert + Masked Relay</option>
                <option>SMS Priority Alert</option>
              </select>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-md bg-midnight-navy hover:bg-light-primary disabled:opacity-60 text-light-on-primary font-mono text-label-md uppercase tracking-widest transition-colors cursor-pointer"
          >
            {submitting
              ? 'AUTHENTICATING...'
              : mode === 'login'
              ? 'SIGN IN'
              : 'REGISTER ACCOUNT'}
          </button>
        </form>

        <div className="pt-3 border-t border-light-outline-variant/60 space-y-2">
          <button
            type="button"
            disabled={submitting}
            onClick={handleDemoLogin}
            className="w-full py-2 rounded-md border border-electric-cyan/70 bg-light-secondary-container/40 hover:bg-light-secondary-container/70 text-light-on-secondary-container font-mono text-label-md uppercase tracking-wider transition-colors cursor-pointer"
          >
            USE DEMO ACCOUNT (demo@findora.ai)
          </button>
          <p className="font-mono text-[11px] text-light-on-surface-variant text-center">
            Demo credentials are pre-seeded for evaluation only.
          </p>
        </div>
      </motion.div>
    </div>
  );
};
