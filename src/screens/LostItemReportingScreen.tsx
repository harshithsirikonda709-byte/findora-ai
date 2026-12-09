import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { useFindora } from '../context/FindoraContext';
import { TopHeader } from '../components/TopHeader';
import { ResilientImage } from '../components/ResilientImage';

const MAP_ZONES = [
  { id: 'T3', label: 'Terminal 3 — Gate B12', x: '26%', y: '34%' },
  { id: 'CA', label: 'Civic Atrium — West Concourse', x: '54%', y: '48%' },
  { id: 'CM', label: 'Central Metro — North Exit', x: '74%', y: '66%' },
];

export const LostItemReportingScreen: React.FC = () => {
  const {
    navigate,
    submitReport,
    uploadPhotos,
    isProcessingAi,
    isAuthenticated,
    openAuthModal,
  } = useFindora();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const todayStr = new Date().toISOString().slice(0, 10);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState('Electronics & Optics');
  const [brand, setBrand] = useState('');
  const [description, setDescription] = useState('');
  const [dateLost, setDateLost] = useState(todayStr);
  const [timeLost, setTimeLost] = useState('14:15');
  const [selectedZone, setSelectedZone] = useState('');
  const [characteristics, setCharacteristics] = useState('');
  const [contactPref, setContactPref] = useState('Encrypted In-App Relay');
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !files.length) return;
    setErrorMsg('');
    setUploadingPhotos(true);
    try {
      const urls = await uploadPhotos(Array.from(files));
      setPhotos((prev) => [...urls, ...prev].slice(0, 4));
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to process selected photographs.'
      );
    } finally {
      setUploadingPhotos(false);
      e.target.value = '';
    }
  };

  const handleNext = () => {
    if (step === 1 && (itemName.trim().length < 2 || description.trim().length < 5)) {
      setErrorMsg('Please enter an item name (min 2 chars) and description (min 5 chars).');
      return;
    }
    if (step === 2 && selectedZone.trim().length < 2) {
      setErrorMsg('Please select or enter the last known location.');
      return;
    }
    setErrorMsg('');
    setStep((s) => (s < 3 ? ((s + 1) as 1 | 2 | 3) : s));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      openAuthModal();
      return;
    }
    if (itemName.trim().length < 2 || description.trim().length < 5) {
      setErrorMsg('Please enter a valid item name and description.');
      setStep(1);
      return;
    }
    if (selectedZone.trim().length < 2) {
      setErrorMsg('Please enter the last known location.');
      setStep(2);
      return;
    }
    if (!characteristics.trim()) {
      setErrorMsg('Please include at least one identifying characteristic for verification.');
      return;
    }
    setErrorMsg('');
    try {
      const result = await submitReport({
        type: 'lost',
        itemName: itemName.trim(),
        category,
        brand: brand.trim(),
        description: description.trim(),
        date: dateLost,
        time: timeLost,
        location: selectedZone.trim(),
        characteristics: characteristics.trim(),
        distinctiveAttributes: characteristics.trim(),
        contactPref,
        photos,
      });
      navigate('ai-matches', result.matchId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit lost item report.');
    }
  };

  return (
    <div className="min-h-screen studio-atmosphere-top flex flex-col justify-between">
      <TopHeader
        backLabel="SELECTION"
        backRoute="selection"
        rightBadge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-surface-container-lowest/85 border border-light-outline-variant/75 font-mono text-label-md text-light-on-surface-variant uppercase tracking-wider tabular-nums whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-electric-cyan" />
            <span>STEP {step} OF 3</span>
          </span>
        }
      />

      <main className="flex-1 w-full max-w-5xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-lg space-y-gutter-md">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-light-secondary-container/60 font-mono text-label-md text-light-on-secondary-container uppercase tracking-widest mb-2">
              <span>SECTION A/1 // MULTI-STEP LOST ITEM INTAKE</span>
            </span>
            <h1 className="font-headline text-display-md-mobile md:text-headline-lg text-light-on-surface uppercase tracking-tight">
              LOST ITEM REPORTING
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-label-md">
            {[
              { n: 1, label: '01 ITEM & PHOTOS' },
              { n: 2, label: '02 TIME & MAP' },
              { n: 3, label: '03 IDENTIFIERS' },
            ].map((s) => (
              <button
                key={s.n}
                type="button"
                onClick={() => setStep(s.n as 1 | 2 | 3)}
                className={`px-3 py-1.5 rounded-full border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  step === s.n
                    ? 'bg-midnight-navy text-light-on-primary border-midnight-navy'
                    : 'bg-light-surface-container-lowest/80 text-light-on-surface-variant border-light-outline-variant hover:border-electric-cyan'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {!isAuthenticated && (
          <div className="p-3.5 rounded-md bg-light-secondary-container/45 border border-electric-cyan/50 flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-body-sm text-light-on-surface">
              Sign in or register to persist lost item reports and run live matching.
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
          onSubmit={handleSubmit}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-lg bg-light-surface-container-lowest/85 backdrop-blur-2xl border border-light-outline-variant/70 p-gutter-lg glass-panel space-y-5"
        >
          {errorMsg && (
            <div className="p-3 rounded-md bg-light-error-container text-light-on-error-container font-mono text-body-sm">
              {errorMsg}
            </div>
          )}

          {step === 1 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
              <div className="lg:col-span-7 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1.5">
                      ITEM NAME *
                    </label>
                    <input
                      type="text"
                      required
                      value={itemName}
                      onChange={(e) => setItemName(e.target.value)}
                      placeholder="e.g. Silver Rangefinder Camera"
                      className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1.5">
                      ITEM CATEGORY
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md"
                    >
                      <option>Electronics &amp; Optics</option>
                      <option>Electronics &amp; Audio</option>
                      <option>Keys &amp; Access Fobs</option>
                      <option>Watches &amp; Jewelry</option>
                      <option>Eyewear &amp; Accessories</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1.5">
                    BRAND / MODEL (OPTIONAL)
                  </label>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="e.g. Fujifilm X100V, Apple, Sony"
                    className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md"
                  />
                </div>
                <div>
                  <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1.5">
                    DETAILED DESCRIPTION *
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Color, material, size, model features, and condition..."
                    className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md"
                  />
                </div>
              </div>

              <div className="lg:col-span-5 space-y-3">
                <label className="block font-mono text-label-md text-light-on-surface-variant uppercase tabular-nums">
                  UPLOAD MULTIPLE PHOTOGRAPHS ({photos.length} ATTACHED)
                </label>
                {photos.length > 0 && (
                  <div className="grid grid-cols-2 gap-2.5">
                    {photos.slice(0, 4).map((photo, idx) => (
                      <div
                        key={`${photo.slice(0, 32)}-${idx}`}
                        className={`relative h-28 rounded-md overflow-hidden border ${
                          idx === 0 ? 'border-electric-cyan/60' : 'border-light-outline-variant/60'
                        }`}
                      >
                        <ResilientImage
                          src={photo}
                          alt={`Upload preview ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-midnight-navy/80 font-mono text-[10px] text-white tabular-nums">
                          IMG_0{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setPhotos((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label={`Remove photo ${idx + 1}`}
                          className="absolute top-1 right-1 w-6 h-6 rounded-full bg-midnight-navy/75 text-white flex items-center justify-center hover:bg-midnight-navy cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[14px]">close</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingPhotos}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full p-4 rounded-md bg-light-surface-container-low hover:bg-light-surface-container border border-dashed border-light-outline-variant hover:border-electric-cyan text-center transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px] text-light-secondary block mx-auto">
                    add_photo_alternate
                  </span>
                  <span className="font-mono text-body-sm text-light-on-surface-variant uppercase">
                    {uploadingPhotos ? 'UPLOADING...' : 'UPLOAD ITEM PHOTOS (JPEG/PNG/WEBP)'}
                  </span>
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg">
              <div className="lg:col-span-5 space-y-4">
                <div>
                  <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1.5">
                    DATE LOST
                  </label>
                  <input
                    type="date"
                    value={dateLost}
                    onChange={(e) => setDateLost(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1.5">
                    APPROXIMATE TIME LOST (UTC)
                  </label>
                  <input
                    type="time"
                    value={timeLost}
                    onChange={(e) => setTimeLost(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1.5">
                    LAST KNOWN LOCATION *
                  </label>
                  <input
                    type="text"
                    required
                    value={selectedZone}
                    onChange={(e) => setSelectedZone(e.target.value)}
                    placeholder="e.g. Terminal 3 — Gate B12"
                    className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md"
                  />
                </div>
              </div>

              <div className="lg:col-span-7 space-y-2">
                <label className="block font-mono text-label-md text-light-on-surface-variant uppercase">
                  MAP LOCATION SELECTION (CLICK PIN)
                </label>
                <div className="relative h-60 rounded-md bg-light-surface-container-low border border-light-outline-variant overflow-hidden">
                  <svg
                    className="w-full h-full opacity-35"
                    viewBox="0 0 400 240"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M0 60 H400 M0 120 H400 M0 180 H400 M100 0 V240 M200 0 V240 M300 0 V240"
                      stroke="#76767E"
                      strokeWidth="0.7"
                    />
                    <circle
                      cx="200"
                      cy="120"
                      r="75"
                      stroke="#00B4D8"
                      strokeWidth="1"
                      strokeDasharray="4 4"
                      fill="none"
                    />
                  </svg>
                  {MAP_ZONES.map((z) => {
                    const active = selectedZone === z.label;
                    return (
                      <button
                        key={z.id}
                        type="button"
                        onClick={() => setSelectedZone(z.label)}
                        style={{ left: z.x, top: z.y }}
                        className={`-translate-x-1/2 -translate-y-1/2 absolute px-2.5 py-1 rounded-full font-mono text-[11px] border shadow-sm transition-all whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-midnight-navy text-white border-electric-cyan scale-105'
                            : 'bg-white/90 text-light-on-surface border-light-outline-variant hover:border-electric-cyan'
                        }`}
                      >
                        {z.id} // {z.label.split(' — ')[0]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1.5">
                  IDENTIFYING CHARACTERISTICS (PRIVATE — NEVER EXPOSED PUBLICLY) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={characteristics}
                  onChange={(e) => setCharacteristics(e.target.value)}
                  placeholder="Engravings, scratches, serial suffix, contents inside pocket or case..."
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md"
                />
              </div>
              <div>
                <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1.5">
                  CONTACT PREFERENCE
                </label>
                <select
                  value={contactPref}
                  onChange={(e) => setContactPref(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md"
                >
                  <option>Encrypted In-App Relay</option>
                  <option>Email Notification + Relay</option>
                  <option>SMS Alert + Security Desk Handoff</option>
                </select>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-2 border-t border-light-outline-variant/50">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3)}
                className="px-4 py-2.5 rounded-md border border-light-outline-variant font-mono text-label-md text-light-on-surface uppercase tracking-wider hover:bg-light-surface-container-low transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                PREVIOUS STEP
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('selection')}
                className="px-4 py-2.5 rounded-md border border-light-outline-variant font-mono text-label-md text-light-on-surface-variant uppercase tracking-wider hover:bg-light-surface-container-low transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                CANCEL
              </button>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-midnight-navy hover:bg-light-primary text-light-on-primary font-mono text-label-md uppercase tracking-widest transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>NEXT STEP</span>
                <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={isProcessingAi}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-midnight-navy hover:bg-light-primary disabled:opacity-60 text-light-on-primary font-mono text-label-md uppercase tracking-widest shadow-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>
                  {isProcessingAi ? 'DISPATCHING AI SCAN...' : 'SUBMIT LOST ITEM REPORT'}
                </span>
                <span className="material-symbols-outlined text-[16px]">radar</span>
              </button>
            )}
          </div>
        </motion.form>
      </main>

      <footer className="w-full max-w-7xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-sm border-t border-light-outline-variant/50 flex items-center justify-between">
        <span className="font-mono text-body-sm text-light-on-surface-variant uppercase">
          FINDORA AI // LOST ITEM REPORTING
        </span>
        <button
          type="button"
          onClick={() => navigate('ai-matches')}
          className="font-mono text-body-sm text-light-secondary uppercase hover:underline cursor-pointer"
        >
          SKIP TO AI MATCHES
        </button>
      </footer>
    </div>
  );
};
