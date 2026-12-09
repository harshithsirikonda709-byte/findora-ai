import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ExperiencePhase,
  ScenarioPanelData,
  WorkflowMode,
} from '../types/findora';
import { IMAGES, SCENARIO_PANELS } from '../data/seedData';
import { useFindora } from '../context/FindoraContext';
import { ScenarioGlassPanel } from '../components/ScenarioGlassPanel';
import { ResilientImage } from '../components/ResilientImage';

const WORKFLOW_DETAILS: Record<
  Exclude<WorkflowMode, null>,
  {
    badge: string;
    title: string;
    description: string;
    cta: string;
  }
> = {
  lost: {
    badge: 'LOST-ITEM WORKFLOW // SECTION A/1',
    title: 'REPORT A LOST BELONGING',
    description:
      'Upload a photo or describe distinguishing marks, last seen location, and timeframe so FINDORA AI can begin autonomous cross-matching.',
    cta: 'LAUNCH LOST ITEM INTAKE',
  },
  found: {
    badge: 'FOUND-ITEM WORKFLOW // SECTION B/2',
    title: 'REPORT A FOUND ITEM',
    description:
      'Log an item you discovered with a quick photograph and pickup zone. FINDORA AI verifies ownership through detective challenge questions.',
    cta: 'SUBMIT FOUND ITEM LOG',
  },
  match: {
    badge: 'MATCH DISCOVERY // 94.8% CONFIDENCE',
    title: 'EXPLORE AI DETECTIVE MATCHES',
    description:
      'Inspect high-probability visual, temporal, and spatial correlations surfaced by the FINDORA AI investigation engine.',
    cta: 'CONFIRM OWNERSHIP SIGNAL',
  },
};

export const LandingScreen: React.FC = () => {
  const { navigate, notifications, submitReport, isAuthenticated, openAuthModal } = useFindora();
  const reducedMotion = useReducedMotion();
  const [phase, setPhase] = useState<ExperiencePhase>('closed');
  const [selectedId, setSelectedId] = useState<string>('case-ev-409');
  const [activeWorkflow, setActiveWorkflow] = useState<WorkflowMode>(null);
  const [workflowSubmitted, setWorkflowSubmitted] = useState(false);
  const [itemTitle, setItemTitle] = useState('');
  const [itemLocation, setItemLocation] = useState('');
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [utcTime, setUtcTime] = useState('00:00');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const timersRef = useRef<number[]>([]);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const mm = String(now.getUTCMinutes()).padStart(2, '0');
      const ss = String(now.getUTCSeconds()).padStart(2, '0');
      setUtcTime(`${mm}:${ss}`);
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const particles = Array.from({ length: 30 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 1.5 + 0.5,
      vx: (Math.random() - 0.5) * 0.16,
      vy: -Math.random() * 0.16 - 0.04,
      cyan: Math.random() > 0.72,
    }));

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    const tick = () => {
      ctx.clearRect(0, 0, width, height);
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.cyan
          ? 'rgba(0, 180, 216, 0.30)'
          : 'rgba(118, 118, 126, 0.22)';
        ctx.fill();
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, [reducedMotion]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setParallax({
      x: (e.clientX - rect.left) / rect.width - 0.5,
      y: (e.clientY - rect.top) / rect.height - 0.5,
    });
  };

  const startInvestigationSequence = (postOpenMode: WorkflowMode = null) => {
    if (phase !== 'closed') return;
    clearTimers();

    if (reducedMotion) {
      setPhase('open');
      if (postOpenMode) {
        setSelectedId(postOpenMode === 'found' ? 'section-b2' : 'section-a1');
        setActiveWorkflow(postOpenMode);
      }
      return;
    }

    setPhase('activating');

    const tDeploy = window.setTimeout(() => {
      setPhase('deploying');
    }, 620);

    const tOpen = window.setTimeout(() => {
      setPhase('open');
      if (postOpenMode) {
        setSelectedId(postOpenMode === 'found' ? 'section-b2' : 'section-a1');
        setActiveWorkflow(postOpenMode);
      }
    }, 1620);

    timersRef.current.push(tDeploy, tOpen);
  };

  const resetToClosedStandby = () => {
    clearTimers();
    setActiveWorkflow(null);
    setWorkflowSubmitted(false);
    setPhase('closed');
  };

  const handleSelectPanel = (panel: ScenarioPanelData) => {
    setSelectedId(panel.id);
    navigate(panel.targetRoute);
  };

  const leftPanels = SCENARIO_PANELS.filter((p) => p.side === 'left');
  const rightPanels = SCENARIO_PANELS.filter((p) => p.side === 'right');

  const isClosedOrActivating = phase === 'closed' || phase === 'activating';
  const isDeployingOrOpen = phase === 'deploying' || phase === 'open';
  const deviceTx = reducedMotion ? 0 : parallax.x * 10;
  const deviceTy = reducedMotion ? 0 : parallax.y * 6;

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setParallax({ x: 0, y: 0 })}
      className="relative min-h-screen studio-atmosphere overflow-x-hidden flex flex-col justify-between"
    >
      {/* Phase 2+ Brighter Studio Lighting Overlay */}
      <motion.div
        animate={{
          opacity: phase === 'closed' ? 0 : phase === 'activating' ? 0.55 : 0.35,
        }}
        transition={{ duration: 0.7 }}
        className="pointer-events-none fixed inset-0 z-0 bg-[radial-gradient(ellipse_65%_55%_at_50%_58%,rgba(255,255,255,0.95),rgba(0,180,216,0.08),transparent)]"
        aria-hidden="true"
      />

      {/* Atmospheric Light Rays & Particle Canvas */}
      <div className="pointer-events-none fixed inset-0 z-0 light-rays" aria-hidden="true" />
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 z-0 opacity-65"
        aria-hidden="true"
      />

      {/* Minimal Top Navigation */}
      <header className="relative z-30 w-full max-w-7xl mx-auto px-gutter-md md:px-gutter-xl pt-gutter-sm flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-md">
          {phase === 'open' && (
            <button
              type="button"
              onClick={resetToClosedStandby}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-surface-container-lowest/85 hover:bg-light-surface-container-lowest border border-light-outline-variant/80 hover:border-electric-cyan font-mono text-label-md text-light-on-surface uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]">arrow_back</span>
              <span>CLOSED STANDBY</span>
            </button>
          )}
          <div className="flex items-center gap-gutter-sm whitespace-nowrap shrink-0">
            <span className="w-2 h-2 rounded-full bg-electric-cyan" />
            <span className="font-mono text-label-md text-light-on-surface uppercase tracking-widest">
              FINDORA AI
            </span>
          </div>
        </div>

        <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-gutter-lg">
          <button
            type="button"
            onClick={() => navigate('selection')}
            className="font-mono text-label-md text-light-on-surface-variant hover:text-light-on-surface uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            INVESTIGATE
          </button>
          <button
            type="button"
            onClick={() => navigate('ai-matches')}
            className="font-mono text-label-md text-light-on-surface-variant hover:text-light-on-surface uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            AI MATCHES
          </button>
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="font-mono text-label-md text-light-on-surface-variant hover:text-light-on-surface uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            DASHBOARD
          </button>
          <button
            type="button"
            onClick={() => navigate('notifications')}
            className="font-mono text-label-md text-light-on-surface-variant hover:text-light-on-surface uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
          >
            ALERTS{unreadCount > 0 ? ` (${unreadCount})` : ''}
          </button>
        </nav>

        <div className="flex items-center gap-gutter-sm shrink-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-surface-container-lowest/85 border border-light-outline-variant/75 font-mono text-label-md text-light-on-surface-variant uppercase tracking-wider whitespace-nowrap">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                phase === 'closed' ? 'bg-electric-cyan/70' : 'bg-electric-cyan animate-pulse'
              }`}
            />
            <span>
              {phase === 'closed' && 'UNIT // CLOSED STANDBY'}
              {phase === 'activating' && 'SCANNING // CORE ACTIVATING'}
              {phase === 'deploying' && 'DEPLOYING // HINGE SEQUENCE'}
              {phase === 'open' && 'UNIT // OPEN LAB NODE 01'}
            </span>
          </span>
        </div>
      </header>

      {/* Main Stage: Tight Hero + Large Centered Closed Machine Above the Fold */}
      <main
        className={`relative z-10 flex-1 w-full max-w-7xl mx-auto px-gutter-md md:px-gutter-xl flex flex-col items-center ${
          isClosedOrActivating
            ? 'justify-center gap-gutter-sm py-gutter-xs'
            : 'justify-between py-gutter-sm'
        }`}
      >
        {/* TOP HEADING AREA */}
        <div className="w-full flex items-center justify-center">
          <AnimatePresence mode="wait">
            {isClosedOrActivating ? (
              <motion.section
                key="hero-closed"
                initial={reducedMotion ? undefined : { opacity: 0, y: 14 }}
                animate={
                  phase === 'activating'
                    ? { opacity: 0.2, y: -10, scale: 0.98 }
                    : { opacity: 1, y: 0, scale: 1 }
                }
                exit={{ opacity: 0, y: -14 }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
                className="text-center flex flex-col items-center gap-gutter-xs max-w-3xl mx-auto"
              >
                <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-light-surface-container-lowest/80 border border-light-outline-variant/70 font-mono text-label-md text-light-secondary uppercase tracking-widest">
                  <span>AUTONOMOUS LOST &amp; FOUND DETECTIVE</span>
                </span>

                <h1 className="font-headline text-display-md-mobile md:text-display-lg text-light-on-surface uppercase tracking-tight leading-none text-balance">
                  EVERY LOST ITEM HAS A WAY HOME.
                </h1>

                <p className="font-body text-body-md md:text-body-lg text-light-on-surface-variant max-w-xl text-balance">
                  Your intelligent AI detective discovers connections between lost belongings and their rightful owners.
                </p>

                <div className="flex flex-wrap items-center justify-center gap-gutter-sm pt-2">
                  <motion.button
                    type="button"
                    whileHover={reducedMotion ? undefined : { scale: 1.03 }}
                    whileTap={reducedMotion ? undefined : { scale: 0.97 }}
                    onClick={() => startInvestigationSequence(null)}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-midnight-navy hover:bg-light-primary text-light-on-primary font-mono text-label-md uppercase tracking-widest shadow-md hover:shadow-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>START INVESTIGATION</span>
                    <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                  </motion.button>

                  <motion.button
                    type="button"
                    whileHover={reducedMotion ? undefined : { scale: 1.02 }}
                    whileTap={reducedMotion ? undefined : { scale: 0.98 }}
                    onClick={() => navigate('found-report')}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-light-surface-container-lowest/85 hover:bg-light-surface-container-lowest border border-light-outline-variant hover:border-electric-cyan text-light-on-surface font-mono text-label-md uppercase tracking-widest backdrop-blur-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px] text-light-secondary">
                      add_a_photo
                    </span>
                    <span>REPORT FOUND ITEM</span>
                  </motion.button>
                </div>
              </motion.section>
            ) : (
              <motion.section
                key="hero-open"
                initial={reducedMotion ? undefined : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{
                  duration: 0.55,
                  delay: phase === 'open' ? 0.05 : 0.35,
                  ease: 'easeOut',
                }}
                className="text-center flex flex-col items-center gap-gutter-sm"
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="5" cy="5" r="1.4" className="fill-light-on-surface" />
                  <circle cx="19" cy="5" r="1.4" className="fill-light-on-surface" />
                  <circle cx="12" cy="12" r="1.6" className="fill-light-on-surface" />
                  <circle cx="5" cy="19" r="1.4" className="fill-light-on-surface" />
                  <circle cx="19" cy="19" r="1.4" className="fill-light-on-surface" />
                </svg>

                <h1 className="font-headline text-display-md-mobile md:text-display-lg text-light-on-surface uppercase tracking-tight leading-none text-balance">
                  CHOOSE YOUR INVESTIGATION
                  <br />
                  TO BEGIN EXPERIENCE
                </h1>
              </motion.section>
            )}
          </AnimatePresence>
        </div>

        {/* PHASE 4 & 5: Floating Evidence Panels + Thin Cyan Connecting Lines */}
        {phase === 'open' && (
          <section aria-label="Investigation Scenarios" className="relative w-full my-gutter-xs">
            <svg
              className="pointer-events-none hidden lg:block absolute inset-x-0 top-12 w-full h-80 z-0"
              viewBox="0 0 1200 320"
              fill="none"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M 160 150 Q 340 245 585 305" stroke="rgba(0, 180, 216, 0.24)" strokeWidth="1" />
              <path d="M 390 195 Q 485 260 592 305" stroke="rgba(0, 180, 216, 0.24)" strokeWidth="1" />
              <path d="M 810 195 Q 715 260 608 305" stroke="rgba(0, 180, 216, 0.24)" strokeWidth="1" />
              <path d="M 1040 150 Q 860 245 615 305" stroke="rgba(0, 180, 216, 0.24)" strokeWidth="1" />

              <path d="M 160 150 Q 340 245 585 305" stroke="#00B4D8" strokeWidth="1.4" strokeLinecap="round" className="pulse-beam" />
              <path d="M 390 195 Q 485 260 592 305" stroke="#00B4D8" strokeWidth="1.4" strokeLinecap="round" className="pulse-beam" />
              <path d="M 810 195 Q 715 260 608 305" stroke="#00B4D8" strokeWidth="1.4" strokeLinecap="round" className="pulse-beam" />
              <path d="M 1040 150 Q 860 245 615 305" stroke="#00B4D8" strokeWidth="1.4" strokeLinecap="round" className="pulse-beam" />
            </svg>

            {/* Desktop 4-Panel Suspended Layout */}
            <div className="relative z-10 hidden lg:flex items-center justify-center gap-gutter-lg xl:gap-gutter-xl">
              <div className="flex items-center gap-gutter-md xl:gap-gutter-lg">
                {leftPanels.map((panel, idx) => (
                  <ScenarioGlassPanel
                    key={panel.id}
                    panel={panel}
                    isSelected={selectedId === panel.id}
                    onSelect={handleSelectPanel}
                    parallax={parallax}
                    reducedMotion={reducedMotion}
                    index={idx}
                  />
                ))}
              </div>

              <div className="w-8 xl:w-14 shrink-0" aria-hidden="true" />

              <div className="flex items-center gap-gutter-md xl:gap-gutter-lg">
                {rightPanels.map((panel, idx) => (
                  <ScenarioGlassPanel
                    key={panel.id}
                    panel={panel}
                    isSelected={selectedId === panel.id}
                    onSelect={handleSelectPanel}
                    parallax={parallax}
                    reducedMotion={reducedMotion}
                    index={idx + 2}
                  />
                ))}
              </div>
            </div>

            {/* Mobile & Tablet Grid */}
            <div className="relative z-10 lg:hidden grid grid-cols-1 sm:grid-cols-2 gap-gutter-md justify-items-center">
              {SCENARIO_PANELS.map((panel, idx) => (
                <ScenarioGlassPanel
                  key={panel.id}
                  panel={panel}
                  isSelected={selectedId === panel.id}
                  onSelect={handleSelectPanel}
                  parallax={{ x: 0, y: 0 }}
                  reducedMotion={reducedMotion}
                  index={idx}
                />
              ))}
            </div>
          </section>
        )}

        {/* CENTRAL MECHANICAL DEVICE */}
        <section
          aria-label="Central Mechanical Detective Device"
          className={`relative w-full flex flex-col items-center justify-center ${
            phase === 'open' ? '-mt-4' : 'mt-0'
          }`}
        >
          <motion.div
            data-spline-ready="true"
            data-spline-container="findora-mechanical-core"
            data-device-state={phase}
            animate={
              phase === 'activating'
                ? { scale: 1.07, y: -10 }
                : phase === 'deploying'
                ? { scale: 1.04, y: -6 }
                : { scale: 1, y: 0 }
            }
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="relative w-full max-w-[740px] flex flex-col items-center pointer-events-none select-none"
            style={{
              transform: `translate3d(${deviceTx}px, ${deviceTy}px, 0)`,
              perspective: '1200px',
            }}
          >
            <div className="relative w-full flex items-center justify-center">
              <motion.div
                animate={{
                  opacity: phase === 'closed' ? 0.55 : phase === 'activating' ? 0.85 : 0.92,
                  scale: phase === 'closed' ? 0.96 : 1.12,
                }}
                transition={{ duration: 0.55 }}
                className={`pointer-events-none absolute inset-x-32 top-6 bottom-6 rounded-full blur-2xl ${
                  phase === 'closed' ? 'bg-electric-cyan/15 seam-glow' : 'bg-electric-cyan/25'
                }`}
                aria-hidden="true"
              />

              {/* CLOSED STATE IMAGE */}
              <motion.div
                animate={{
                  opacity: isDeployingOrOpen ? 0 : 1,
                  scale: isDeployingOrOpen ? 0.96 : 1,
                }}
                transition={{
                  duration: 0.45,
                  delay: isDeployingOrOpen ? 0.28 : 0,
                  ease: 'easeInOut',
                }}
                className="flex items-center justify-center"
              >
                <ResilientImage
                  src={IMAGES.deviceClosed}
                  alt="FINDORA AI silver and pearl-white mechanical unit in closed standby state"
                  className="w-auto h-72 sm:h-80 md:h-[360px] object-contain mix-blend-multiply device-blend"
                />
              </motion.div>

              {/* OPEN STATE IMAGE */}
              <motion.div
                initial={false}
                animate={{
                  opacity: isDeployingOrOpen ? 1 : 0,
                  scale: isDeployingOrOpen ? 1 : 0.92,
                }}
                transition={{
                  duration: 0.65,
                  delay: phase === 'deploying' ? 0.28 : 0,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="absolute flex items-center justify-center"
              >
                <ResilientImage
                  src={IMAGES.deviceOpen}
                  alt="FINDORA AI silver and pearl-white mechanical unit in fully open winged configuration"
                  className="w-auto h-72 sm:h-80 md:h-[360px] object-contain mix-blend-multiply device-blend"
                />
              </motion.div>

              {phase === 'closed' && !reducedMotion && (
                <motion.div
                  animate={{ x: [-120, 140], opacity: [0, 0.35, 0] }}
                  transition={{
                    duration: 4.5,
                    repeat: Infinity,
                    repeatDelay: 2.2,
                    ease: 'easeInOut',
                  }}
                  className="pointer-events-none absolute inset-y-12 w-24 -skew-x-12 bg-gradient-to-r from-transparent via-white/70 to-transparent blur-md"
                  aria-hidden="true"
                />
              )}

              {phase === 'activating' && !reducedMotion && (
                <motion.div
                  initial={{ y: -150, opacity: 0 }}
                  animate={{ y: 150, opacity: [0, 0.95, 0.95, 0] }}
                  transition={{ duration: 0.58, ease: 'easeInOut' }}
                  className="pointer-events-none absolute inset-x-28 h-10 rounded-full bg-gradient-to-b from-transparent via-electric-cyan/45 to-transparent blur-sm"
                  aria-hidden="true"
                />
              )}

              {phase === 'deploying' && !reducedMotion && (
                <>
                  <motion.div
                    initial={{ opacity: 0.92, rotateZ: 0, rotateY: 0, x: 0 }}
                    animate={{ opacity: 0, rotateZ: -38, rotateY: -36, x: -72 }}
                    transition={{ duration: 0.58, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                    style={{ transformOrigin: 'bottom right' }}
                    className="pointer-events-none absolute left-28 top-10 bottom-10 w-32 rounded-l-xl bg-gradient-to-r from-light-surface-container-high/95 via-light-surface-bright/85 to-electric-cyan/20 border border-light-outline-variant/60 shadow-lg"
                    aria-hidden="true"
                  />
                  <motion.div
                    initial={{ opacity: 0.92, rotateZ: 0, rotateY: 0, x: 0 }}
                    animate={{ opacity: 0, rotateZ: 38, rotateY: 36, x: 72 }}
                    transition={{ duration: 0.58, delay: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    style={{ transformOrigin: 'bottom left' }}
                    className="pointer-events-none absolute right-28 top-10 bottom-10 w-32 rounded-r-xl bg-gradient-to-l from-light-surface-container-high/95 via-light-surface-bright/85 to-electric-cyan/20 border border-light-outline-variant/60 shadow-lg"
                    aria-hidden="true"
                  />
                </>
              )}
            </div>

            <div
              className="pointer-events-none -mt-5 w-88 h-5 rounded-full bg-midnight-navy/15 blur-xl"
              aria-hidden="true"
            />

            <div className="mt-2 inline-flex items-center gap-2 px-4 py-1 rounded-full bg-light-surface-container-lowest/90 backdrop-blur-md border border-light-outline-variant/80 shadow-sm">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  phase === 'closed' ? 'bg-midnight-navy' : 'bg-electric-cyan'
                }`}
              />
              <span className="font-mono text-label-md text-light-on-surface uppercase tracking-widest tabular-nums">
                {phase === 'closed' && 'FINDORA UNIT // CLOSED STATE'}
                {phase === 'activating' && 'SCANNING CORE // UNLOCKING'}
                {phase === 'deploying' && 'HINGES DEPLOYING // SEQUENTIAL'}
                {phase === 'open' && `FINDORA // ${selectedId.toUpperCase()}`}
              </span>
            </div>
          </motion.div>
        </section>
      </main>

      {/* Bottom Telemetry Bar */}
      <footer className="relative z-30 w-full max-w-7xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-sm border-t border-light-outline-variant/50 flex flex-col sm:flex-row items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-md">
          <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
            {utcTime} UTC
          </span>
          <span className="hidden md:inline font-mono text-body-sm text-light-on-surface-variant uppercase">
            {phase === 'open'
              ? 'SELECT AN INVESTIGATION SCENARIO PANEL TO PROCEED'
              : 'CLICK START INVESTIGATION TO DEPLOY DETECTIVE CORE'}
          </span>
        </div>
        <p className="font-mono text-body-sm text-light-on-surface-variant uppercase">
          FINDORA AI // AUTONOMOUS LOST &amp; FOUND LABORATORY
        </p>
      </footer>

      {/* Optional Quick Workflow Modal */}
      {activeWorkflow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-gutter-md bg-midnight-navy/25 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="workflow-modal-title"
        >
          <motion.div
            initial={reducedMotion ? undefined : { opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 280, damping: 24 }}
            className="w-full max-w-lg rounded-lg bg-light-surface-container-lowest/95 backdrop-blur-2xl border border-electric-cyan/60 p-gutter-lg scenario-glass"
          >
            <div className="flex items-center justify-between gap-gutter-sm mb-gutter-sm">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-light-secondary-container/70 font-mono text-label-md text-light-on-secondary-container uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-electric-cyan" />
                <span>{WORKFLOW_DETAILS[activeWorkflow].badge}</span>
              </span>
              <button
                type="button"
                onClick={() => setActiveWorkflow(null)}
                className="p-1.5 rounded-full hover:bg-light-surface-container-high text-light-on-surface-variant transition-colors cursor-pointer"
                aria-label="Close workflow panel"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <h2
              id="workflow-modal-title"
              className="font-headline text-headline-lg text-light-on-surface uppercase tracking-tight mb-2"
            >
              {WORKFLOW_DETAILS[activeWorkflow].title}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant mb-gutter-md">
              {WORKFLOW_DETAILS[activeWorkflow].description}
            </p>

            {workflowSubmitted ? (
              <div className="p-gutter-md rounded-md bg-light-secondary-container/45 border border-electric-cyan/60 mb-gutter-lg space-y-1.5">
                <div className="flex items-center gap-2 font-mono text-label-md text-light-on-surface uppercase tracking-wider">
                  <span className="material-symbols-outlined text-[18px] text-light-secondary">
                    verified
                  </span>
                  <span>
                    {activeWorkflow === 'match'
                      ? 'OWNERSHIP SIGNAL CONFIRMED // HANDOFF READY'
                      : 'CASE REGISTERED // AI DETECTIVE SCAN ACTIVE'}
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {itemTitle ? `Logged "${itemTitle}"` : 'Evidence dossier'} has been indexed into FINDORA LAB NODE 01.
                </p>
              </div>
            ) : activeWorkflow === 'match' ? (
              <div className="space-y-3 mb-gutter-lg">
                <div className="flex items-center gap-3 p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant/60">
                  <ResilientImage
                    src={IMAGES.watchFound}
                    alt="Matched steel chronograph"
                    className="w-16 h-16 rounded object-cover border border-light-outline-variant/50"
                  />
                  <div className="min-w-0">
                    <p className="font-headline text-title-md text-light-on-surface uppercase">
                      STEEL CHRONOGRAPH // 94.8% MATCH
                    </p>
                    <p className="font-mono text-body-sm text-light-on-surface-variant">
                      CIVIC ATRIUM // DESK 04 • 18 MIN AGO
                    </p>
                  </div>
                </div>
                <input
                  type="text"
                  value={itemTitle}
                  onChange={(e) => setItemTitle(e.target.value)}
                  placeholder="Verify unique serial or engraving detail..."
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:ring-1 focus:ring-electric-cyan font-body text-body-md text-light-on-surface"
                />
              </div>
            ) : (
              <div className="space-y-3 mb-gutter-lg">
                <input
                  type="text"
                  value={itemTitle}
                  onChange={(e) => setItemTitle(e.target.value)}
                  placeholder={
                    activeWorkflow === 'lost'
                      ? 'Item name (e.g. Silver Rangefinder Camera)'
                      : 'Found item (e.g. Wireless Studio Headphones)'
                  }
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:ring-1 focus:ring-electric-cyan font-body text-body-md text-light-on-surface"
                />
                <input
                  type="text"
                  value={itemLocation}
                  onChange={(e) => setItemLocation(e.target.value)}
                  placeholder={
                    activeWorkflow === 'lost'
                      ? 'Last seen location & approximate time'
                      : 'Discovery location & pickup desk'
                  }
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:ring-1 focus:ring-electric-cyan font-body text-body-md text-light-on-surface"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <button
                type="button"
                onClick={() => setActiveWorkflow(null)}
                className="px-4 py-2.5 rounded-md border border-light-outline-variant font-mono text-label-md text-light-on-surface-variant uppercase tracking-wider hover:bg-light-surface-container-low transition-colors cursor-pointer"
              >
                RETURN TO SELECTION
              </button>
              {workflowSubmitted ? (
                <button
                  type="button"
                  onClick={resetToClosedStandby}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-midnight-navy hover:bg-light-primary text-light-on-primary font-mono text-label-md uppercase tracking-wider transition-colors cursor-pointer"
                >
                  <span>RESET TO STANDBY</span>
                  <span className="material-symbols-outlined text-[16px]">home</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={async () => {
                    if (activeWorkflow === 'match') {
                      setActiveWorkflow(null);
                      navigate('ai-matches');
                      return;
                    }
                    if (!isAuthenticated) {
                      openAuthModal();
                      return;
                    }
                    if (!itemTitle.trim() || !itemLocation.trim()) {
                      setActiveWorkflow(null);
                      navigate(activeWorkflow === 'lost' ? 'lost-report' : 'found-report');
                      return;
                    }
                    const today = new Date().toISOString().slice(0, 10);
                    await submitReport({
                      type: activeWorkflow,
                      itemName: itemTitle.trim(),
                      category: 'Electronics & Optics',
                      description: `${itemTitle.trim()} reported near ${itemLocation.trim()}`,
                      date: today,
                      time: '12:00',
                      location: itemLocation.trim(),
                      characteristics: itemTitle.trim(),
                      contactPref: 'Encrypted In-App Relay',
                      photos: [],
                    });
                    setWorkflowSubmitted(true);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-midnight-navy hover:bg-light-primary text-light-on-primary font-mono text-label-md uppercase tracking-wider transition-colors cursor-pointer"
                >
                  <span>{WORKFLOW_DETAILS[activeWorkflow].cta}</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};
