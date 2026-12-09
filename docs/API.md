# FINDORA AI REST API Documentation

Base URL: `/api`
Authentication: `Authorization: Bearer <jwt_token>`

## System

- `GET /api/health` — Returns service health, SQLite status, active matching engine (`gemini` or `deterministic_baseline`), and timestamp.

## Authentication

- `POST /api/auth/register` — Body: `{ email, password, displayName, contactMode? }`. Returns `201 { token, user }`.
- `POST /api/auth/login` — Body: `{ email, password }`. Returns `200 { token, user }`.
- `GET /api/auth/me` *(Auth required)* — Returns `{ user }`.
- `PATCH /api/auth/me` *(Auth required)* — Updates `displayName` and/or `contactMode`.

## Image Uploads

- `POST /api/uploads` *(Auth required)* — Accepts `multipart/form-data` (`photos` files) or JSON `{ photos: string[] }` (base64 data URLs). Validates magic bytes (`JPEG`, `PNG`, `WEBP`, `GIF`) and file size (`<= 5MB`), saves to `./uploads` and `item_images` table, and returns `201 { images: [{ id, url, mimeType, sizeBytes }] }`.
- `GET /uploads/:filename` — Serves stored images safely with `X-Content-Type-Options: nosniff`.

## Lost Items

- `POST /api/lost-items` *(Auth required)* — Creates a lost item report (JSON or multipart) and runs automated match discovery. Returns `201 { item, discovery }`.
- `GET /api/lost-items` — Lists lost items (`?mine=true`, `?category=...`, `?status=...`). Private characteristics are stripped unless viewed by the owner.
- `GET /api/lost-items/:id` — Returns single lost item (`characteristics` visible only to owner).
- `PUT /api/lost-items/:id` *(Auth required, owner only)* — Updates lost item fields.
- `DELETE /api/lost-items/:id` *(Auth required, owner only)* — Deletes lost item.

## Found Items

- `POST /api/found-items` *(Auth required)* — Creates a found item report (JSON or multipart) and runs automated match discovery. Returns `201 { item, discovery }`.
- `GET /api/found-items` — Lists found items (`?mine=true`, `?category=...`). Hidden identifying notes are never exposed publicly.
- `GET /api/found-items/:id` — Returns single found item summary.

## Matching Engine

- `POST /api/matches/discover` *(Auth required)* — Body: `{ lostItemId?, foundItemId?, minConfidence? }`. Evaluates candidate pairs across category, description, visual descriptors/images, brand/marks, location proximity, and timestamps. Returns `{ investigationId, engineMode, isAiConfirmed, matches }`.
- `GET /api/matches` — Lists ranked match correlations (`?includeDemo=false` to omit demo records).
- `GET /api/matches/:id` — Returns detailed match breakdown and similarity signals. Handoff code stays masked until verification passes.

## Ownership Verification

- `POST /api/verifications` *(Auth required)* — Body: `{ matchId }`. Creates/returns 4 private ownership prompts.
- `GET /api/verifications/:id` *(Auth required, claimant only)* — Returns status, prompts, score, and feedback (never exposes submitted or reference answers).
- `POST /api/verifications/:id/submit` *(Auth required, claimant only)* — Body: `{ answers: { q1, q2, q3, q4 } }`. Scores claim against confidential traits; on score `>= 70`, marks match `VERIFIED` and issues a `recovery_requests` record with `handoffCode`.

## Recovery & Handover

- `POST /api/recoveries` *(Auth required, verified claimant)* — Body: `{ matchId, pickupPoint? }`.
- `GET /api/recoveries` *(Auth required)* — Lists recovery requests for the current user (claimant or finder).
- `PATCH /api/recoveries/:id/status` *(Auth required, participant)* — Body: `{ status: 'READY_FOR_PICKUP' | 'SCHEDULED' | 'RECOVERED' | 'CANCELLED', handoffCode? }`. Validates `handoffCode` when marking `RECOVERED` and closes the match and item records.

## Dashboard & Notifications

- `GET /api/dashboard` *(Auth required)* — Returns SQLite-backed user profile, stats, dashboard items, `lostItems`, and `foundItems`.
- `GET /api/notifications` *(Auth required)* — Lists user notifications ordered newest first.
- `PATCH /api/notifications/:id/read` *(Auth required, owner)* — Marks a single notification read.
- `PATCH /api/notifications/read-all` *(Auth required)* — Marks all notifications read for the current user.
