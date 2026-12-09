import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { loadConfig, type AppConfig } from './server/config.ts';
import { openDatabase } from './server/db/database.ts';
import { seedDemoDataIfEmpty } from './server/db/seed.ts';
import { createApiRouter } from './server/routes/api.ts';
import { isSafeStoredFilename } from './server/services/uploadService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createBackendApp(overrides: Partial<AppConfig> = {}) {
  const config = loadConfig(overrides);
  fs.mkdirSync(config.uploadDir, { recursive: true });
  const db = openDatabase(config.dbPath);
  seedDemoDataIfEmpty(db);

  const app = express();
  app.disable('x-powered-by');

  // Basic security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Serve uploaded images safely
  app.get('/uploads/:filename', (req, res) => {
    const filename = req.params.filename;
    if (!isSafeStoredFilename(filename)) {
      res.status(400).json({ error: 'Invalid filename.' });
      return;
    }
    const fullPath = path.join(config.uploadDir, filename);
    if (!fs.existsSync(fullPath)) {
      res.status(404).json({ error: 'Image not found.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(fullPath);
  });

  app.use('/api', createApiRouter(db, config));

  return { app, db, config };
}

async function startServer() {
  const { app, config } = createBackendApp();

  if (config.nodeEnv !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(config.port, '0.0.0.0', () => {
    console.log(
      `FINDORA AI server running at http://localhost:${config.port} (engine=${
        config.geminiApiKey ? 'gemini' : 'deterministic_baseline'
      })`
    );
  });
}

const isEntrypoint =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isEntrypoint) {
  startServer().catch((err) => {
    console.error('Failed to start FINDORA AI server:', err);
    process.exit(1);
  });
}
