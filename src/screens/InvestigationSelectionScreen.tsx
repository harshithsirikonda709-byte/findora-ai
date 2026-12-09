import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ScenarioPanelData } from '../types/findora';
import { IMAGES, SCENARIO_PANELS } from '../data/seedData';
import { useFindora } from '../context/FindoraContext';
import { ScenarioGlassPanel } from '../components/ScenarioGlassPanel';
import { ResilientImage } from '../components/ResilientImage';

const WingedMechanicalDevice: React.FC<{
  selectedId: string;
  parallax: { x: number; y: number };
  reducedMotion: boolean | null;
}> = ({ selectedId, parallax, reducedMotion }) => {
  const tx = reducedMotion ? 0 : parallax.x * 10;
  const ty = reducedMotion ? 0 : parallax.y * 6;

  return (
    <motion.div
      initial={reducedMotion ? undefined : { opacity: 0.7, scale: 0.94, y: 14 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.7, ease: 'easeOut' }}
      data-spline-ready="true"
      data-spline-container="winged-mechanical-pedestal"
      data-device-state="open"
      className="relative w-full max-w-3xl mx-auto flex flex-col items-center pointer-events-none select-none"
      style={{
        transform: `translate3d(${tx}px, ${ty}px, 0)`,
        transition: 'transform 180ms ease-out',
        perspective: '1200px',
      }}
    >
      <motion.div
        className="relative w-full max-w-[700px] flex items-center justify-center"
        animate={
          reducedMotion
            ? undefined
            : {
                y: [0, -4, 0],
                scale: [1, 1.008, 1],
              }
        }
        transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
      >
        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0, scale: 0.6 }}
          animate={{ opacity: 0.85, scale: 1 }}
          transition={{ duration: 0.55, delay: 0.32, ease: 'easeOut' }}
          className="pointer-events-none absolute inset-x-36 top-8 bottom-8 rounded-full bg-electric-cyan/20 blur-2xl"
          aria-hidden="true"
        />

        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0 }}
          animate={{ opacity: 0.85 }}
          transition={{ duration: 0.5, delay: 0.25 }}
          className="pointer-events-none absolute left-10 top-10 w-44 h-28 rounded-full bg-light-surface-bright/85 blur-2xl wing-glow"
          aria-hidden="true"
        />
        <motion.div
          initial={reducedMotion ? undefined : { opacity: 0 }}
          animate={{ opacity: 0.85 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="pointer-events-none absolute right-10 top-10 w-44 h-28 rounded-full bg-light-surface-bright/85 blur-2xl wing-glow"
          aria-hidden="true"
        />

        <ResilientImage
          src={IMAGES.deviceOpen}
          alt="Futuristic white and brushed silver mechanical pedestal with two hinged side panels open outward"
          className="w-auto h-72 md:h-80 object-contain mix-blend-multiply device-blend"
        />

        {!reducedMotion && (
          <>
            <motion.div
              initial={{ opacity: 0.92, rotateY: 0, scaleX: 1 }}
              animate={{ opacity: 0, rotateY: -78, scaleX: 0.35 }}
              transition={{ duration: 0.52, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: 'right center' }}
              className="pointer-events-none absolute left-16 top-8 bottom-8 w-44 rounded-l-xl bg-gradient-to-r from-light-surface-container-high/90 to-light-surface-bright/70 border border-light-outline-variant/50 backdrop-blur-md"
              aria-hidden="true"
            />
            <motion.div
              initial={{ opacity: 0.92, rotateY: 0, scaleX: 1 }}
              animate={{ opacity: 0, rotateY: 78, scaleX: 0.35 }}
              transition={{ duration: 0.52, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: 'left center' }}
              className="pointer-events-none absolute right-16 top-8 bottom-8 w-44 rounded-r-xl bg-gradient-to-l from-light-surface-container-high/90 to-light-surface-bright/70 border border-light-outline-variant/50 backdrop-blur-md"
              aria-hidden="true"
            />
          </>
        )}
      </motion.div>

      <div
        className="pointer-events-none -mt-5 w-96 h-5 rounded-full bg-midnight-navy/15 blur-xl"
        aria-hidden="true"
      />

      <div className="mt-2 inline-flex items-center gap-2 px-4 py-1 rounded-full bg-light-surface-container-lowest/90 backdrop-blur-md border border-light-outline-variant/80 shadow-sm">
        <span className="w-1.5 h-1.5 rounded-full bg-electric-cyan" />
        <span className="font-mono text-label-md text-light-on-surface uppercase tracking-widest tabular-nums">
          FINDORA // {selectedId.toUpperCase()}
        </span>
      </div>
    </motion.div>
  );
};

export const InvestigationSelectionScreen: React.FC = () => {
  const { navigate } = useFindora();
  const reducedMotion = useReducedMotion();
  const [selectedId, setSelectedId] = useState<string>('case-ev-409');
  const [isReturning, setIsReturning] = useState(false);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [utcTime, setUtcTime] = useState('26:05');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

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

    const particles = Array.from({ length: 24 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 1.4 + 0.5,
      vx: (Math.random() - 0.5) * 0.18,
      vy: (Math.random() - 0.5) * 0.18,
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

  const handleSelectPanel = (panel: ScenarioPanelData) => {
    setSelectedId(panel.id);
    navigate(panel.targetRoute);
  };

  const handleBackToLanding = () => {
    if (isReturning) return;
    if (reducedMotion) {
      navigate('landing');
      return;
    }
    setIsReturning(true);
    setTimeout(() => {
      navigate('landing');
    }, 380);
  };

  const leftPanels = SCENARIO_PANELS.filter((p) => p.side === 'left');
  const rightPanels = SCENARIO_PANELS.filter((p) => p.side === 'right');

  return (
    <motion.div
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setParallax({ x: 0, y: 0 })}
      animate={isReturning ? { opacity: 0.1, scale: 0.97 } : { opacity: 1, scale: 1 }}
      transition={{ duration: 0.4, ease: 'easeInOut' }}
      className="relative min-h-screen studio-atmosphere overflow-x-hidden flex flex-col justify-between"
    >
      <div className="pointer-events-none fixed inset-0 z-0 light-rays" aria-hidden="true" />
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 z-0 opacity-65"
        aria-hidden="true"
      />

      {/* Top Navigation */}
      <header className="relative z-30 w-full max-w-7xl mx-auto px-gutter-md md:px-gutter-xl pt-gutter-md flex items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-md">
          <button
            type="button"
            onClick={handleBackToLanding}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-surface-container-lowest/85 hover:bg-light-surface-container-lowest border border-light-outline-variant/80 hover:border-electric-cyan font-mono text-label-md text-light-on-surface uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[15px]">arrow_back</span>
            <span>LANDING</span>
          </button>
          <span className="font-mono text-label-md text-light-on-surface uppercase tracking-widest whitespace-nowrap shrink-0">
            FINDORA AI
          </span>
        </div>

        <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-gutter-lg">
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
            className="font-mono text-label-md text-light-on-surface-variant hover:text-light-on-surface uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            NOTIFICATIONS
          </button>
        </nav>

        <div className="flex items-center gap-gutter-sm shrink-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-surface-container-lowest/80 border border-light-outline-variant/70 font-mono text-label-md text-light-on-surface-variant uppercase tracking-wider whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-electric-cyan" />
            <span>LAB NODE 01</span>
          </span>
        </div>
      </header>

      {/* Main Centered Composition */}
      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-gutter-md md:px-gutter-xl flex flex-col items-center justify-between py-gutter-sm">
        <section className="text-center flex flex-col items-center gap-gutter-sm mt-gutter-xs mb-gutter-sm">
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
        </section>

        <section aria-label="Investigation Scenarios" className="relative w-full my-gutter-sm">
          <div className="hidden lg:flex items-center justify-center gap-gutter-lg xl:gap-gutter-xl">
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
                  size="large"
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
                  size="large"
                />
              ))}
            </div>
          </div>

          <div className="lg:hidden grid grid-cols-1 sm:grid-cols-2 gap-gutter-md justify-items-center">
            {SCENARIO_PANELS.map((panel, idx) => (
              <ScenarioGlassPanel
                key={panel.id}
                panel={panel}
                isSelected={selectedId === panel.id}
                onSelect={handleSelectPanel}
                parallax={{ x: 0, y: 0 }}
                reducedMotion={reducedMotion}
                index={idx}
                size="large"
              />
            ))}
          </div>
        </section>

        <section aria-label="Central Mechanical Device" className="w-full -mt-6">
          <WingedMechanicalDevice
            selectedId={selectedId}
            parallax={parallax}
            reducedMotion={reducedMotion}
          />
        </section>
      </main>

      {/* Bottom Telemetry Bar */}
      <footer className="relative z-30 w-full max-w-7xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-sm border-t border-light-outline-variant/50 flex flex-col sm:flex-row items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-md">
          <svg width="56" height="14" viewBox="0 0 56 14" fill="none" aria-hidden="true">
            <rect x="0" y="0" width="2" height="14" className="fill-light-on-surface" />
            <rect x="4" y="0" width="1" height="14" className="fill-light-on-surface" />
            <rect x="7" y="0" width="3" height="14" className="fill-light-on-surface" />
            <rect x="13" y="0" width="1.5" height="14" className="fill-light-on-surface" />
            <rect x="17" y="0" width="2.5" height="14" className="fill-light-on-surface" />
            <rect x="22" y="0" width="1" height="14" className="fill-light-on-surface" />
            <rect x="26" y="0" width="3" height="14" className="fill-light-on-surface" />
            <rect x="32" y="0" width="1.5" height="14" className="fill-light-on-surface" />
            <rect x="36" y="0" width="2" height="14" className="fill-light-on-surface" />
            <rect x="41" y="0" width="1" height="14" className="fill-light-on-surface" />
            <rect x="45" y="0" width="3" height="14" className="fill-light-on-surface" />
            <rect x="51" y="0" width="2" height="14" className="fill-light-on-surface" />
          </svg>
          <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
            {utcTime}
          </span>
          <span className="hidden md:inline font-mono text-body-sm text-light-on-surface-variant uppercase">
            SELECT A SCENARIO PANEL TO INITIALIZE INVESTIGATION
          </span>
        </div>
        <p className="font-mono text-body-sm text-light-on-surface-variant uppercase">
          FINDORA AI // AUTONOMOUS LOST &amp; FOUND LABORATORY
        </p>
      </footer>
    </motion.div>
  );
};
