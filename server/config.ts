import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

export interface AppConfig {
  port: number;
  nodeEnv: string;
  dbPath: string;
  uploadDir: string;
  jwtSecret: string;
  geminiApiKey: string | null;
  geminiModel: string;
  maxUploadSizeBytes: number;
  maxFilesPerUpload: number;
  rateLimitWindowMs: number;
  rateLimitMaxRequests: number;
  authRateLimitMaxRequests: number;
}

export function loadConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  const rawKey = process.env.GEMINI_API_KEY?.trim();
  const geminiApiKey =
    rawKey && rawKey !== 'MY_GEMINI_API_KEY' && rawKey.length > 8 ? rawKey : null;

  return {
    port: Number(process.env.PORT) || 3000,
    nodeEnv: process.env.NODE_ENV || 'development',
    dbPath: process.env.DATABASE_PATH
      ? path.resolve(ROOT_DIR, process.env.DATABASE_PATH)
      : path.join(ROOT_DIR, 'data', 'findora.sqlite'),
    uploadDir: process.env.UPLOAD_DIR
      ? path.resolve(ROOT_DIR, process.env.UPLOAD_DIR)
      : path.join(ROOT_DIR, 'uploads'),
    jwtSecret:
      process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16
        ? process.env.JWT_SECRET
        : 'findora-dev-secret-change-in-production-2026',
    geminiApiKey,
    geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    maxUploadSizeBytes: Number(process.env.MAX_UPLOAD_SIZE_BYTES) || 5 * 1024 * 1024,
    maxFilesPerUpload: Number(process.env.MAX_FILES_PER_UPLOAD) || 4,
    rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 60 * 1000,
    rateLimitMaxRequests: Number(process.env.RATE_LIMIT_MAX_REQUESTS) || 120,
    authRateLimitMaxRequests: Number(process.env.AUTH_RATE_LIMIT_MAX_REQUESTS) || 30,
    ...overrides,
  };
}
