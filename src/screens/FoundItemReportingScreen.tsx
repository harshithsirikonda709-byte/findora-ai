import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import { useFindora } from '../context/FindoraContext';
import { TopHeader } from '../components/TopHeader';
import { ResilientImage } from '../components/ResilientImage';

export const FoundItemReportingScreen: React.FC = () => {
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
  const [itemName, setItemName] = useState('');
  const [category, setCategory] = useState('Electronics & Audio');
  const [brand, setBrand] = useState('');
  const [description, setDescription] = useState('');
  const [dateFound, setDateFound] = useState(todayStr);
  const [timeFound, setTimeFound] = useState('14:40');
  const [location, setLocation] = useState('');
  const [custodyStatus, setCustodyStatus] = useState('Turned in to Security Concierge Desk');
  const [hiddenNotes, setHiddenNotes] = useState('');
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
      setErrorMsg(err instanceof Error ? err.message : 'Failed to upload photos.');
    } finally {
      setUploadingPhotos(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      openAuthModal();
      return;
    }
    setErrorMsg('');
    try {
      const result = await submitReport({
        type: 'found',
        itemName: itemName.trim(),
        category,
        brand: brand.trim(),
        description: description.trim(),
        date: dateFound,
        time: timeFound,
        location: location.trim(),
        custodyStatus,
        characteristics: hiddenNotes.trim(),
        distinctiveAttributes: hiddenNotes.trim(),
        contactPref,
        photos,
      });
      navigate('ai-matches', result.matchId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit found item report.');
    }
  };

  return (
    <div className="min-h-screen studio-atmosphere-top flex flex-col justify-between">
      <TopHeader
        backLabel="LANDING"
        backRoute="landing"
        rightBadge={
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-surface-container-lowest/85 border border-light-outline-variant/75 font-mono text-label-md text-light-on-surface-variant uppercase tracking-wider whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-electric-cyan" />
            <span>FOUND INTAKE // B2</span>
          </span>
        }
      />

      <main className="flex-1 w-full max-w-5xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-lg space-y-4">
        <div>
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-light-secondary-container/60 font-mono text-label-md text-light-on-secondary-container uppercase tracking-widest mb-2">
            <span>SECTION B/2 // FOUND ITEM REPORTING</span>
          </span>
          <h1 className="font-headline text-display-md-mobile md:text-headline-lg text-light-on-surface uppercase tracking-tight">
            REPORT A FOUND ITEM
          </h1>
        </div>

        {!isAuthenticated && (
          <div className="p-3.5 rounded-md bg-light-secondary-container/45 border border-electric-cyan/50 flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-body-sm text-light-on-surface">
              Sign in or register to log found items and trigger automated cross-matching.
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

        {errorMsg && (
          <div className="p-3 rounded-md bg-light-error-container text-light-on-error-container font-mono text-body-sm">
            {errorMsg}
          </div>
        )}

        <motion.form
          onSubmit={handleSubmit}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg"
        >
          <div className="lg:col-span-5 rounded-lg bg-light-surface-container-lowest/80 backdrop-blur-2xl border border-light-outline-variant/70 p-gutter-md glass-panel space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-label-md text-light-on-surface uppercase">
                ITEM PHOTOGRAPHS
              </span>
              <span className="font-mono text-body-sm text-light-secondary tabular-nums">
                {photos.length} ATTACHED
              </span>
            </div>

            <div className="h-44 rounded-md overflow-hidden border border-electric-cyan/60">
              <ResilientImage
                src={photos[0] || ''}
                alt="Found item main photo"
                fallbackLabel="Upload item photograph"
                className="w-full h-full object-cover"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              {photos[1] ? (
                <div className="relative h-20 rounded overflow-hidden border border-light-outline-variant/50">
                  <ResilientImage
                    src={photos[1]}
                    alt="Alternate angle"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== 1))}
                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-midnight-navy/75 text-white flex items-center justify-center cursor-pointer"
                    aria-label="Remove second photo"
                  >
                    <span className="material-symbols-outlined text-[12px]">close</span>
                  </button>
                </div>
              ) : (
                <div className="h-20 rounded border border-light-outline-variant/40 bg-light-surface-container-low flex items-center justify-center font-mono text-[10px] text-light-on-surface-variant uppercase">
                  OPTIONAL ANGLE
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
                className="h-20 rounded border border-dashed border-light-outline-variant hover:border-electric-cyan bg-light-surface-container-low hover:bg-light-surface-container flex flex-col items-center justify-center transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px] text-light-secondary">
                  add_a_photo
                </span>
                <span className="font-mono text-[10px] text-light-on-surface-variant uppercase">
                  {uploadingPhotos ? 'UPLOADING...' : 'ADD PHOTO'}
                </span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-lg bg-light-surface-container-lowest/85 backdrop-blur-2xl border border-light-outline-variant/70 p-gutter-lg glass-panel space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1">
                  ITEM NAME *
                </label>
                <input
                  type="text"
                  required
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="e.g. Wireless Studio Headphones"
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md"
                />
              </div>
              <div>
                <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1">
                  CATEGORY
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md"
                >
                  <option>Electronics &amp; Audio</option>
                  <option>Electronics &amp; Optics</option>
                  <option>Watches &amp; Jewelry</option>
                  <option>Keys &amp; Access Fobs</option>
                  <option>Eyewear &amp; Accessories</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1">
                  BRAND (OPTIONAL)
                </label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="e.g. Sony, Bose, Omega"
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md"
                />
              </div>
              <div>
                <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1">
                  HIDDEN IDENTIFIER NOTE (FOR VERIFICATION)
                </label>
                <input
                  type="text"
                  value={hiddenNotes}
                  onChange={(e) => setHiddenNotes(e.target.value)}
                  placeholder="e.g. Scratch on left hinge, engraving..."
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md"
                />
              </div>
            </div>

            <div>
              <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1">
                DESCRIPTION *
              </label>
              <textarea
                rows={2}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Color, materials, notable markings, and discovery context..."
                className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1">
                  DATE FOUND
                </label>
                <input
                  type="date"
                  value={dateFound}
                  onChange={(e) => setDateFound(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md tabular-nums"
                />
              </div>
              <div>
                <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1">
                  TIME FOUND (UTC)
                </label>
                <input
                  type="time"
                  value={timeFound}
                  onChange={(e) => setTimeFound(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1">
                  FOUND LOCATION *
                </label>
                <input
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Central Library — Quiet Wing Desk 12"
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md"
                />
              </div>
              <div>
                <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1">
                  CURRENT CUSTODY STATUS
                </label>
                <select
                  value={custodyStatus}
                  onChange={(e) => setCustodyStatus(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md"
                >
                  <option>Turned in to Security Concierge Desk</option>
                  <option>In My Safe Custody</option>
                  <option>Deposited in Smart Locker 04</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-mono text-label-md text-light-on-surface-variant uppercase mb-1">
                CONTACT PREFERENCE
              </label>
              <select
                value={contactPref}
                onChange={(e) => setContactPref(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant focus:border-electric-cyan focus:outline-none font-body text-body-md"
              >
                <option>Encrypted In-App Relay</option>
                <option>Desk Handoff Only</option>
                <option>Email Alert + Masked Relay</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-2">
              <button
                type="button"
                onClick={() => navigate('selection')}
                className="px-4 py-2.5 rounded-md border border-light-outline-variant font-mono text-label-md text-light-on-surface-variant uppercase tracking-wider hover:bg-light-surface-container-low transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                BACK TO SELECTION
              </button>
              <button
                type="submit"
                disabled={isProcessingAi}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-midnight-navy hover:bg-light-primary disabled:opacity-60 text-light-on-primary font-mono text-label-md uppercase tracking-widest shadow-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>
                  {isProcessingAi ? 'INDEXING FOUND ITEM...' : 'SUBMIT FOUND ITEM'}
                </span>
                <span className="material-symbols-outlined text-[16px]">check_circle</span>
              </button>
            </div>
          </div>
        </motion.form>
      </main>

      <footer className="w-full max-w-7xl mx-auto px-gutter-md md:px-gutter-xl py-gutter-sm border-t border-light-outline-variant/50 flex items-center justify-between">
        <span className="font-mono text-body-sm text-light-on-surface-variant uppercase">
          FINDORA AI // FOUND ITEM REPORTING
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
