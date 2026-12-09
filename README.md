# FINDORA AI

Autonomous Lost & Found Detective application with a TypeScript/Express backend, persistent SQLite database (`node:sqlite`), local image upload storage, deterministic baseline matching + optional Gemini multimodal correlation, private ownership verification, and recovery coordination.

## Prerequisites

- **Node.js** `>= 22.14` (tested on Node `v24.19.0` with built-in `node:sqlite`)
- **npm** `>= 10`

## Setup & Installation

1. Install dependencies (already included in workspace):
   ```bash
   npm install
   ```
2. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   - Set `JWT_SECRET` to a strong random string (at least 16+ characters).
   - Optionally set `GEMINI_API_KEY` to enable server-side Gemini multimodal matching and verification. When omitted or left as `"MY_GEMINI_API_KEY"`, FINDORA automatically uses its transparent deterministic baseline engine without claiming AI-vision confirmation.

3. Initialize the SQLite database & run migrations:
   ```bash
   npm run migrate
   ```
   This creates `./data/findora.sqlite`, applies `server/db/migrations/001_initial_schema.sql`, and seeds a clearly labeled demonstration account (`demo@findora.ai` / `DemoUser!2026`) only if `users` is empty.

## Running the Application

- **Development mode** (Express API + Vite HMR middleware on `http://localhost:3000`):
  ```bash
  npm run dev
  ```
- **Production mode**:
  ```bash
  npm run build
  NODE_ENV=production npm start
  ```

## Verification & Testing

- **TypeScript typecheck**:
  ```bash
  npm run lint
  ```
- **Backend integration test suite**:
  ```bash
  npm test
  ```
- **Frontend production build**:
  ```bash
  npm run build
  ```

## Project Structure

- `server.ts` — Express server entry point, security headers, static `/uploads` serving, and Vite/dist integration
- `server/config.ts` — Environment configuration loader
- `server/db/migrations/001_initial_schema.sql` — Relational SQLite schema (9 tables + indexes)
- `server/db/database.ts` — Idempotent migration runner & SQLite connection
- `server/db/seed.ts` — Non-destructive demo seeder (`is_demo = 1`)
- `server/db/migrate.ts` — Standalone CLI database initializer
- `server/middleware/auth.ts` — HMAC-SHA256 JWT authentication middleware
- `server/middleware/rateLimit.ts` — In-memory IP rate limiter
- `server/routes/api.ts` — All REST API routes under `/api`
- `server/services/matchingEngine.ts` — Deterministic baseline + optional Gemini multimodal matching engine
- `server/services/verificationEngine.ts` — Private ownership challenge generation & scoring
- `server/services/uploadService.ts` — Multipart & base64 image upload validation and local disk storage
- `server/services/repository.ts` — Database queries, privacy-safe projections, and match discovery orchestration
- `server/validation/schemas.ts` — Strict request payload validation
- `src/` — Existing 10-screen React frontend connected to `/api/*`
- `tests/api.test.ts` — Automated integration test suite
- `docs/API.md` — REST API endpoint reference
- `docs/TEST_REPORT.md` — Executed test and build report
