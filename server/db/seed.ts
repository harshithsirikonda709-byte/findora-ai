import type { DatabaseSync } from 'node:sqlite';
import { hashPassword } from '../utils/crypto.ts';

export const DEMO_ACCOUNT = {
  id: 'USR-DEMO-001',
  email: 'demo@findora.ai',
  password: 'DemoUser!2026',
  displayName: 'Demo Investigator (M. Kovacs)',
  contactMode: 'Encrypted In-App Relay',
};

const DEMO_IMAGES = {
  cameraLost:
    'https://lh3.googleusercontent.com/aida/ALJJyrBWcND4_VqIbLiSOiSAa3ppUxg_XRTJeJxe0sbSR0WCeX68D5E9997Z8Frw85ApGxay7MTOvYFQ5ZDe57weL1mJ_P45wi5jRgqkl8UeSYtXfluljWcNOeFwAIH2Gmajnau5QXel0IBUCkmzhd6cVyxP88hlg8sNsPCA55W3RA6jf96ATa-QB2GBXO7o0ciYZgOIIIKYUb4XEkfax4CmCIw75xAI1-oTS_1ZR3Aw3gK4tLWpJUSQ-OBFV-JobLzt',
  keysLost:
    'https://lh3.googleusercontent.com/aida/ALJJyrBHIzOVXv3QFE9OhCxKQ-Ox2JtN4sKgey1R7XSzObWusuA-IZPLjrMtc0sr97zrFmsQM-h11fKsJ3Z7D-TvJaoXMcqssL7t02gCKdHIo6dsVDdgKutklZWhtG4YrJ1bnpVmUrFV2gVEBv4X9WetTRrJCb9jUXQ2QpDmCUShiQYApmU7ZZ3u20NvbVWjJ5TTwi2OwKfl3YMZyfUBsU6G1nPyQK4X4hhc2GhGO3RKoLbZlC7T8SWF1lQ6nuye',
  watchFound:
    'https://lh3.googleusercontent.com/aida/ALJJyrC2VlEopwJAazONCj_jrM9Z1FL6fKeQ9H-mB5iawKmwHodKX1xMsk80r1xRomnSUMhZ4oS8qiqfAgsd6yw6Hkp6xLRX5e9kWtmimr8njVZat1QmO5Isfd94DR6lzk5EDkytsMkQ-31jmRKrfzcTvUssAHuWAaoZy8tP1TaPPwRnZMO8FLYnVO4J5fOHjBGNw2Y0tHbqzb8rnsZNhI4O6Y7gR1zJSnZRGR_Nx3h--aClR2mSTejpwGNxlLLl5enT',
  headphonesFound:
    'https://lh3.googleusercontent.com/aida/ALJJyrD87iwqMuMmCJtBkBgRetnkPlf8Btycb7DzxIut9kMBKcq1IBV6mRu2vSuViNHwKxDHiaP5WgjRglXZj9-5ZUYYlj6sTJ2pO6AC5uK4hYqEeP9ZoGlK8ur7tPkPLVGDic2uv-hMuNFh-PBYerY8NCWH1KnwsfKcWTHuuq4BATWxp0puVY6cgcEMdtKmTKOhPxavglsYmkmcl-G6e66J_lDEc0wu7zSjQsjpqM-wJiCDaUhqDD3dJd3qt4Ci21xZLuw6Iw',
  glassesLost:
    'https://lh3.googleusercontent.com/aida/ALJJyrDC9H42uyjJphxs602LC8yzgb4ryPBxjDhtF5xwUrlk9aWcYCLKN6xLRBr2fA6R_At4oXjWLKFHWZCaxZ4A4dVlywmKWJ-sWxHquI6R3fjyqMi3X0axTDgmUH7585SMibxSvcO6SJt6IPLluEhFjZ0gcCSve1eLjzgLumQo7gNd-6LPrjY17dm8XQ3ixRqz2O-3N_9EPEEconH-_yYpWXIgaTVGgJA82V0mOR7t_2VIdDwCdQchmMqvhgYavYXP',
};

/**
 * Idempotently seeds realistic demonstration records across watches, keys,
 * cameras, bags, and electronics without overwriting or deleting existing user data.
 */
export function seedDemoDataIfEmpty(db: DatabaseSync): void {
  const now = '2026-12-09T14:45:00.000Z';
  const finderId = 'USR-DEMO-FINDER';

  db.exec('BEGIN;');
  try {
    const insertUser = db.prepare(`
      INSERT OR IGNORE INTO users (id, email, password_hash, display_name, contact_mode, role, is_demo, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);

    insertUser.run(
      DEMO_ACCOUNT.id,
      DEMO_ACCOUNT.email,
      hashPassword(DEMO_ACCOUNT.password),
      DEMO_ACCOUNT.displayName,
      DEMO_ACCOUNT.contactMode,
      'user',
      now,
      now
    );

    insertUser.run(
      finderId,
      'concierge-demo@findora.ai',
      hashPassword(DEMO_ACCOUNT.password),
      'Civic Atrium Security Desk (Demo)',
      'Desk Handoff Only',
      'staff',
      now,
      now
    );

    const insertLost = db.prepare(`
      INSERT OR IGNORE INTO lost_items (
        id, user_id, item_name, category, brand, color, description, date_lost, time_lost, location,
        latitude, longitude, private_characteristics, distinctive_attributes, contact_pref, status, is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);

    // 1. Watches
    insertLost.run(
      'REP-L-409',
      DEMO_ACCOUNT.id,
      'Stainless Steel Chronograph',
      'Watches & Jewelry',
      'ChronoLab',
      'Silver / Black',
      'Brushed stainless steel chronograph watch with matte black dial and deployment clasp.',
      '2026-12-09',
      '14:15',
      'Terminal 3 — West Concourse',
      37.6152,
      -122.3899,
      'Caseback engraved "M.K. 2024", two micro-scratches on lower brushed steel clasp, matte black travel pouch and spare link, serial ending in 4920.',
      'Brushed steel bracelet, black dial, silver deployment clasp',
      'Encrypted In-App Relay',
      'MATCHED',
      now,
      now
    );

    // 2. Keys
    insertLost.run(
      'REP-L-412',
      DEMO_ACCOUNT.id,
      'Titanium Key Fob & Navy Leather Tag',
      'Keys & Access Fobs',
      'KeyVault',
      'Navy / Titanium',
      'Titanium smart key fob attached to stitched navy leather luggage tag and two brass keys.',
      '2026-12-09',
      '13:41',
      'Central Metro — North Exit',
      37.6171,
      -122.3872,
      'Stamped initials M.K. inside navy leather tag, slight wear on lock icon, 2 brass house keys.',
      'Titanium fob, stitched navy leather tag, brass split ring',
      'Encrypted In-App Relay',
      'MATCHED',
      now,
      now
    );

    // 3. Cameras
    insertLost.run(
      'REP-L-401',
      DEMO_ACCOUNT.id,
      'Silver Rangefinder Camera',
      'Electronics & Optics',
      'Fujifilm X100V',
      'Silver / Black',
      'Compact silver 35mm rangefinder camera with black leatherette body wrap and 35mm lens.',
      '2026-12-09',
      '14:15',
      'Terminal 3 — Gate B12',
      37.6158,
      -122.3904,
      'Small scratch near right strap lug; UV filter attached; 32GB SD card inside.',
      'Silver top plate, black leatherette wrap, 35mm prime lens',
      'Encrypted In-App Relay',
      'MATCHED',
      now,
      now
    );

    // 4. Bags
    insertLost.run(
      'REP-L-415',
      DEMO_ACCOUNT.id,
      'Ballistic Nylon Messenger Bag',
      'Bags & Luggage',
      'Peak Design',
      'Charcoal',
      'Charcoal weatherproof ballistic nylon messenger bag with brushed aluminum buckle and padded laptop sleeve.',
      '2026-12-09',
      '11:20',
      'Concourse Cafe — Mezzanine Table 06',
      37.6145,
      -122.3882,
      'Blue microfiber cloth in front zip pocket, orange luggage tag hidden inside divider, small coffee stain on base.',
      'Charcoal nylon, aluminum quick-release buckle, padded strap',
      'Encrypted In-App Relay',
      'MATCHED',
      now,
      now
    );

    // 5. Electronics
    insertLost.run(
      'REP-L-420',
      DEMO_ACCOUNT.id,
      'Wireless Studio Headphones',
      'Electronics & Audio',
      'Studio Pro',
      'Matte Black',
      'Matte black over-ear wireless studio headphones with brushed aluminum headband hinges.',
      '2026-12-09',
      '14:00',
      'Central Library — Quiet Wing Booth 04',
      37.6188,
      -122.3852,
      'Braided USB-C cable inside right earcup pouch, small nick on left aluminum slider, paired Bluetooth name MK-STUDIO.',
      'Matte black earcups, brushed aluminum hinges',
      'Encrypted In-App Relay',
      'RECOVERED',
      now,
      now
    );

    const insertFound = db.prepare(`
      INSERT OR IGNORE INTO found_items (
        id, user_id, item_name, category, brand, color, description, date_found, time_found, location,
        latitude, longitude, custody_status, hidden_identifying_notes, distinctive_attributes, contact_pref, status, is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);

    insertFound.run(
      'REP-F-118',
      finderId,
      'Stainless Steel Chronograph Watch',
      'Watches & Jewelry',
      'ChronoLab',
      'Silver / Black',
      'Stainless steel chronograph with black dial and silver clasp found near atrium seating.',
      '2026-12-09',
      '14:33',
      'Civic Atrium — Desk 04',
      37.6163,
      -122.3891,
      'Turned in to Security Concierge Desk',
      'Engraving M.K. 2024 on caseback, two clasp scratches, travel pouch included, serial 4920.',
      'Brushed steel bracelet, black dial, silver clasp',
      'Desk Handoff Only',
      'MATCHED',
      now,
      now
    );

    insertFound.run(
      'REP-F-412',
      finderId,
      'Key Fob & Navy Leather Tag',
      'Keys & Access Fobs',
      'KeyVault',
      'Navy / Titanium',
      'Smart key fob with stitched navy leather tag and brass keys turned in at metro escalator bank.',
      '2026-12-09',
      '13:52',
      'Central Metro — Security Desk 02',
      37.6174,
      -122.3869,
      'Turned in to Security Concierge Desk',
      'Initials M.K. stamped inside navy tag, 2 brass house keys, worn lock icon.',
      'Titanium fob, stitched navy leather tag, brass keys',
      'Desk Handoff Only',
      'MATCHED',
      now,
      now
    );

    insertFound.run(
      'REP-F-305',
      finderId,
      'Compact 35mm Rangefinder Camera',
      'Electronics & Optics',
      'Fujifilm X100V',
      'Silver / Black',
      'Silver rangefinder camera with black leatherette wrap and attached 35mm lens found at boarding lounge.',
      '2026-12-09',
      '14:48',
      'Terminal 3 — Lost Property Vault',
      37.6159,
      -122.3901,
      'Deposited in Smart Locker 04',
      'Scratch near right strap lug, UV filter mounted, 32GB SD card inside.',
      'Silver top plate, black leatherette wrap, 35mm lens',
      'Desk Handoff Only',
      'MATCHED',
      now,
      now
    );

    insertFound.run(
      'REP-F-415',
      finderId,
      'Charcoal Messenger Laptop Bag',
      'Bags & Luggage',
      'Peak Design',
      'Charcoal',
      'Charcoal ballistic nylon messenger bag with aluminum buckle left at mezzanine seating.',
      '2026-12-09',
      '11:45',
      'Concourse Cafe — Security Desk 01',
      37.6147,
      -122.388,
      'Turned in to Security Concierge Desk',
      'Blue microfiber cloth in front pocket, orange luggage tag inside divider.',
      'Charcoal nylon, aluminum buckle, padded laptop sleeve',
      'Desk Handoff Only',
      'MATCHED',
      now,
      now
    );

    insertFound.run(
      'REP-F-204',
      finderId,
      'Wireless Studio Headphones',
      'Electronics & Audio',
      'Studio Pro',
      'Matte Black',
      'Matte black over-ear wireless headphones with brushed aluminum headband hinges.',
      '2026-12-09',
      '14:40',
      'Central Library — Quiet Wing Desk 12',
      37.619,
      -122.385,
      'Turned in to Security Concierge Desk',
      'Braided USB-C cable in right pouch, nick on left aluminum slider, Bluetooth name MK-STUDIO.',
      'Matte black earcups, brushed aluminum hinges',
      'Encrypted In-App Relay',
      'RECOVERED',
      now,
      now
    );

    const insertImg = db.prepare(`
      INSERT OR IGNORE INTO item_images (
        id, item_type, lost_item_id, found_item_id, uploaded_by,
        original_filename, stored_filename, mime_type, size_bytes, url, is_primary, is_demo, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 1, 1, ?)
    `);

    insertImg.run('IMG-DEMO-1', 'lost', 'REP-L-409', null, DEMO_ACCOUNT.id, 'watch_lost.jpg', 'demo_watch_lost.jpg', 'image/jpeg', DEMO_IMAGES.watchFound, now);
    insertImg.run('IMG-DEMO-2', 'lost', 'REP-L-401', null, DEMO_ACCOUNT.id, 'camera_lost.jpg', 'demo_camera_lost.jpg', 'image/jpeg', DEMO_IMAGES.cameraLost, now);
    insertImg.run('IMG-DEMO-3', 'lost', 'REP-L-412', null, DEMO_ACCOUNT.id, 'keys_lost.jpg', 'demo_keys_lost.jpg', 'image/jpeg', DEMO_IMAGES.keysLost, now);
    insertImg.run('IMG-DEMO-4', 'lost', 'REP-L-415', null, DEMO_ACCOUNT.id, 'bag_lost.jpg', 'demo_bag_lost.jpg', 'image/jpeg', DEMO_IMAGES.glassesLost, now);
    insertImg.run('IMG-DEMO-5', 'lost', 'REP-L-420', null, DEMO_ACCOUNT.id, 'headphones_lost.jpg', 'demo_headphones_lost.jpg', 'image/jpeg', DEMO_IMAGES.headphonesFound, now);

    insertImg.run('IMG-DEMO-6', 'found', null, 'REP-F-118', finderId, 'watch_found.jpg', 'demo_watch_found.jpg', 'image/jpeg', DEMO_IMAGES.watchFound, now);
    insertImg.run('IMG-DEMO-7', 'found', null, 'REP-F-412', finderId, 'keys_found.jpg', 'demo_keys_found.jpg', 'image/jpeg', DEMO_IMAGES.keysLost, now);
    insertImg.run('IMG-DEMO-8', 'found', null, 'REP-F-305', finderId, 'camera_found.jpg', 'demo_camera_found.jpg', 'image/jpeg', DEMO_IMAGES.cameraLost, now);
    insertImg.run('IMG-DEMO-9', 'found', null, 'REP-F-415', finderId, 'bag_found.jpg', 'demo_bag_found.jpg', 'image/jpeg', DEMO_IMAGES.glassesLost, now);
    insertImg.run('IMG-DEMO-10', 'found', null, 'REP-F-204', finderId, 'headphones_found.jpg', 'demo_headphones_found.jpg', 'image/jpeg', DEMO_IMAGES.headphonesFound, now);

    const insertMatch = db.prepare(`
      INSERT OR IGNORE INTO ai_matches (
        id, investigation_id, lost_item_id, found_item_id,
        overall_confidence, visual_similarity, description_similarity,
        location_proximity_score, temporal_compatibility_score,
        proximity_summary, time_compat_summary, spatial_vector, temporal_delta,
        signals_json, explanation, engine_mode, is_ai_confirmed, status, is_demo, created_at, updated_at
      ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'deterministic_baseline', 0, ?, 1, ?, ?)
    `);

    insertMatch.run(
      'FD-118',
      'REP-L-409',
      'REP-F-118',
      94.8,
      96,
      93,
      95,
      92,
      '140m (Terminal 3 -> Civic Atrium)',
      '+18 MIN AFTER LOSS',
      '140 meters along Pedestrian Corridor B',
      '+18 minutes from reported loss',
      JSON.stringify([
        { label: 'VISUAL & FORM SIMILARITY (DEMO)', value: 96, note: '[DEMO] Brushed steel link profile, black dial, silver clasp.' },
        { label: 'DESCRIPTION SIMILARITY', value: 93, note: '[DEMO] Stainless steel chronograph, black dial, deployment clasp.' },
        { label: 'LOCATION PROXIMITY', value: 95, note: '[DEMO] 140m corridor between Terminal 3 & Civic Atrium Desk 04.' },
        { label: 'DATE / TIME COMPATIBILITY', value: 92, note: '[DEMO] Found 18 minutes after reported loss window.' },
      ]),
      '[DEMO RECORD] Watches category demonstration match between Terminal 3 West Concourse and Civic Atrium Desk 04.',
      'PENDING',
      now,
      now
    );

    insertMatch.run(
      'EV-409',
      'REP-L-412',
      'REP-F-412',
      92.4,
      95,
      90,
      91,
      94,
      '220m (Central Metro North)',
      '+11 MIN AFTER LOSS',
      '220 meters from Central Metro North Exit to Security Desk 02',
      '+11 minutes from reported loss',
      JSON.stringify([
        { label: 'VISUAL & FORM SIMILARITY (DEMO)', value: 95, note: '[DEMO] Titanium fob contour and navy stitched leather tag.' },
        { label: 'DESCRIPTION SIMILARITY', value: 90, note: '[DEMO] Smart key fob paired with navy leather tag and brass keys.' },
        { label: 'LOCATION PROXIMITY', value: 91, note: '[DEMO] 220m radius along Central Metro North Escalator Bank.' },
        { label: 'DATE / TIME COMPATIBILITY', value: 94, note: '[DEMO] Found 11 minutes after reported loss timestamp.' },
      ]),
      '[DEMO RECORD] Keys category demonstration match near Central Metro North.',
      'PENDING',
      now,
      now
    );

    insertMatch.run(
      'FD-305',
      'REP-L-401',
      'REP-F-305',
      91.2,
      93,
      92,
      90,
      89,
      '85m (Terminal 3 Gate B12 -> Vault)',
      '+33 MIN AFTER LOSS',
      '85 meters inside Terminal 3 Departure Concourse',
      '+33 minutes from reported loss',
      JSON.stringify([
        { label: 'VISUAL & FORM SIMILARITY (DEMO)', value: 93, note: '[DEMO] Silver top plate and black leatherette rangefinder body.' },
        { label: 'DESCRIPTION SIMILARITY', value: 92, note: '[DEMO] Fujifilm X100V 35mm compact rangefinder camera.' },
        { label: 'LOCATION PROXIMITY', value: 90, note: '[DEMO] 85m within Terminal 3 boarding lounge.' },
        { label: 'DATE / TIME COMPATIBILITY', value: 89, note: '[DEMO] Logged 33 minutes after boarding gate departure.' },
      ]),
      '[DEMO RECORD] Cameras category demonstration match in Terminal 3.',
      'PENDING',
      now,
      now
    );

    insertMatch.run(
      'FD-312',
      'REP-L-415',
      'REP-F-415',
      88.6,
      88,
      91,
      89,
      86,
      '60m (Concourse Cafe -> Desk 01)',
      '+25 MIN AFTER LOSS',
      '60 meters between Mezzanine Table 06 and Security Desk 01',
      '+25 minutes from reported loss',
      JSON.stringify([
        { label: 'VISUAL & FORM SIMILARITY (DEMO)', value: 88, note: '[DEMO] Charcoal ballistic nylon profile and aluminum buckle.' },
        { label: 'DESCRIPTION SIMILARITY', value: 91, note: '[DEMO] Peak Design charcoal messenger laptop bag.' },
        { label: 'LOCATION PROXIMITY', value: 89, note: '[DEMO] 60m within Concourse Cafe mezzanine zone.' },
        { label: 'DATE / TIME COMPATIBILITY', value: 86, note: '[DEMO] Turned in 25 minutes after loss.' },
      ]),
      '[DEMO RECORD] Bags category demonstration match at Concourse Cafe.',
      'PENDING',
      now,
      now
    );

    insertMatch.run(
      'FD-204',
      'REP-L-420',
      'REP-F-204',
      89.3,
      91,
      88,
      92,
      87,
      '45m (Library Quiet Wing)',
      '+40 MIN AFTER LOSS',
      '45 meters between Quiet Wing Booth 04 and Desk 12',
      '+40 minutes from reported loss',
      JSON.stringify([
        { label: 'VISUAL & FORM SIMILARITY (DEMO)', value: 91, note: '[DEMO] Matte black earcup geometry and brushed aluminum hinges.' },
        { label: 'DESCRIPTION SIMILARITY', value: 88, note: '[DEMO] Over-ear wireless studio headphones with aluminum sliders.' },
        { label: 'LOCATION PROXIMITY', value: 92, note: '[DEMO] 45m within Central Library Quiet Wing.' },
        { label: 'DATE / TIME COMPATIBILITY', value: 87, note: '[DEMO] Logged 40 minutes after library study session.' },
      ]),
      '[DEMO RECORD] Electronics category demonstration match (completed demo recovery).',
      'RECOVERED',
      now,
      now
    );

    db.prepare(`
      INSERT OR IGNORE INTO ownership_verifications (
        id, match_id, claimant_user_id, prompts_json, answers_json, score, verified,
        feedback, engine_mode, status, attempt_count, is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, NULL, 96.0, 1, ?, 'deterministic_baseline', 'VERIFIED', 1, 1, ?, ?)
    `).run(
      'VRF-DEMO-204',
      'FD-204',
      DEMO_ACCOUNT.id,
      JSON.stringify([
        'What are the unique characteristics of your Wireless Studio Headphones?',
        'Describe any identifying marks or scratches.',
        'What accessories were associated with it?',
        'Provide additional ownership evidence.',
      ]),
      '[DEMO RECORD] Ownership verified for Wireless Studio Headphones.',
      now,
      now
    );

    db.prepare(`
      INSERT OR IGNORE INTO recovery_records (
        id, match_id, verification_id, claimant_user_id, finder_user_id,
        handoff_code, pickup_point, status, confirmed_at, is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'RECOVERED', ?, 1, ?, ?)
    `).run(
      'RC-088',
      'FD-204',
      'VRF-DEMO-204',
      DEMO_ACCOUNT.id,
      finderId,
      'FND-308-204',
      'Central Library — Quiet Wing Desk 12 (Turned in to Security Concierge Desk)',
      now,
      now,
      now
    );

    const insertNotif = db.prepare(`
      INSERT OR IGNORE INTO notifications (
        id, user_id, type, title, detail, target_route, match_id, cta, is_read, is_demo, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
    `);

    insertNotif.run(
      'NOTIF-DEMO-1',
      DEMO_ACCOUNT.id,
      'MATCH ALERT',
      '[DEMO] 94.8% Potential Match Found — Stainless Steel Chronograph',
      'Demonstration correlation with Civic Atrium Desk 04 (140m radius, +18 min).',
      'match-details',
      'FD-118',
      'VIEW MATCH DETAILS',
      0,
      now
    );

    insertNotif.run(
      'NOTIF-DEMO-2',
      DEMO_ACCOUNT.id,
      'VERIFICATION REQUEST',
      '[DEMO] Ownership Challenge Ready — Case FD-118',
      'Test the 4-question private ownership verification workflow on this demo match.',
      'verification',
      'FD-118',
      'VERIFY OWNERSHIP',
      0,
      now
    );

    insertNotif.run(
      'NOTIF-DEMO-3',
      DEMO_ACCOUNT.id,
      'INVESTIGATION UPDATE',
      '[DEMO] Key Fob & Camera Matches Indexed',
      'Demo correlations surfaced for EV-409 (Keys) and FD-305 (Camera).',
      'ai-matches',
      'EV-409',
      'VIEW RESULTS',
      0,
      now
    );

    insertNotif.run(
      'NOTIF-DEMO-4',
      DEMO_ACCOUNT.id,
      'RECOVERY UPDATE',
      '[DEMO] Handover Completed — Wireless Studio Headphones',
      'Demo recovery record RC-088 closed at Central Library Desk 12.',
      'recovery',
      'FD-204',
      'VIEW RECEIPT',
      1,
      now
    );

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}
