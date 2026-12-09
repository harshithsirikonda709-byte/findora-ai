import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ScenarioPanelData } from '../types/findora';
import { ResilientImage } from './ResilientImage';

interface ScenarioGlassPanelProps {
  panel: ScenarioPanelData;
  isSelected: boolean;
  onSelect: (panel: ScenarioPanelData) => void;
  parallax: { x: number; y: number };
  reducedMotion: boolean | null;
  index: number;
  size?: 'compact' | 'large';
}

export const ScenarioGlassPanel: React.FC<ScenarioGlassPanelProps> = ({
  panel,
  isSelected,
  onSelect,
  parallax,
  reducedMotion,
  index,
  size = 'compact',
}) => {
  const [hovered, setHovered] = useState(false);

  const tx = reducedMotion ? 0 : parallax.x * panel.depth * 340;
  const ty = reducedMotion ? 0 : parallax.y * panel.depth * 200;

  const sizeClasses =
    size === 'large'
      ? 'w-56 xl:w-64 h-72 xl:h-80'
      : 'w-52 xl:w-60 h-68 xl:h-76';

  return (
    <motion.div
      initial={reducedMotion ? undefined : { opacity: 0, y: 28, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.6, delay: 0.12 + index * 0.09, ease: 'easeOut' }}
      className={`relative ${panel.offsetYClass} ${hovered || isSelected ? 'z-50' : panel.zIndexClass} cursor-pointer`}
      style={{
        transform: `translate3d(${tx}px, ${ty}px, 0)`,
        transition: 'transform 160ms ease-out',
        perspective: '1200px',
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => onSelect(panel)}
      role="button"
      tabIndex={0}
      aria-pressed={isSelected}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(panel);
        }
      }}
    >
      <motion.div
        animate={reducedMotion ? undefined : { y: panel.floatY }}
        transition={{ duration: panel.floatDuration, repeat: Infinity, ease: 'easeInOut' }}
      >
        <motion.div
          animate={{
            rotateY: hovered || isSelected ? 0 : panel.rotateY,
            scale: hovered || isSelected ? 1.06 : panel.scale,
            y: hovered || isSelected ? -8 : 0,
          }}
          transition={{ type: 'spring', stiffness: 250, damping: 22 }}
          style={{ transformStyle: 'preserve-3d' }}
        >
          {/* Folder Tab Header */}
          <div className="flex items-end">
            <div
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-t-md border-t border-l border-r backdrop-blur-2xl transition-colors duration-state-change ${
                hovered || isSelected
                  ? 'bg-light-surface-container-lowest/90 border-electric-cyan'
                  : 'bg-light-surface-container-high/65 border-light-outline-variant/70'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  hovered || isSelected ? 'bg-electric-cyan' : 'bg-light-on-surface'
                }`}
              />
              <span className="font-mono text-label-md text-light-on-surface uppercase tracking-wider whitespace-nowrap">
                {panel.tabTitle}
              </span>
            </div>
          </div>

          {/* Translucent Glass Panel */}
          <article
            className={`relative ${sizeClasses} rounded-b-lg rounded-tr-lg bg-light-surface-container-lowest/55 backdrop-blur-2xl border p-4 flex flex-col justify-between scenario-glass transition-colors duration-state-change ${
              hovered || isSelected
                ? 'border-electric-cyan'
                : 'border-light-outline-variant/65'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-headline text-title-md text-light-on-surface tracking-wide uppercase truncate">
                {panel.subtitle}
              </span>
              <span
                className={`material-symbols-outlined text-[16px] shrink-0 ${
                  hovered || isSelected ? 'text-light-secondary' : 'text-light-on-surface-variant'
                }`}
                aria-hidden="true"
              >
                {panel.locked ? 'lock' : 'verified'}
              </span>
            </div>

            {/* Evidence Thumbnail */}
            <div className="relative my-2 flex-1 rounded-md overflow-hidden bg-light-surface-container-low/65 border border-light-outline-variant/40">
              <ResilientImage
                src={panel.imageSrc}
                alt={panel.imageAlt}
                className="w-full h-full object-cover"
              />
              <svg
                className="pointer-events-none absolute inset-0 w-full h-full opacity-25"
                viewBox="0 0 200 160"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <line x1="0" y1="0" x2="200" y2="160" stroke="#76767E" strokeWidth="0.7" />
                <line x1="200" y1="0" x2="0" y2="160" stroke="#76767E" strokeWidth="0.7" />
              </svg>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant/40">
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-electric-cyan" />
                <span className="font-mono text-body-sm text-light-on-surface-variant uppercase tracking-wider">
                  {panel.statusLabel}
                </span>
              </div>
              <span className="font-mono text-body-sm text-light-secondary uppercase">
                {isSelected ? 'ACTIVE' : 'SELECT'}
              </span>
            </div>
          </article>
        </motion.div>
      </motion.div>

      {/* Subtle Suspended Shadow Beneath Panel */}
      <div
        className="pointer-events-none mx-auto mt-3 w-36 h-3 rounded-full bg-midnight-navy/10 blur-lg"
        aria-hidden="true"
      />
    </motion.div>
  );
};
