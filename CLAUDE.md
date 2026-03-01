# Ubiqisense Upload Portal

## What this is

Customer-facing web app where customers/partners upload floor plan files for a project. Part of the Ubiqisense project orchestration system.

URL pattern: `https://upload.ubiqisense.com/p/{projectCode}` (e.g. `/p/10001`)

## How it fits in the system

```
Deal created in HubSpot
  → Intake Agent creates GDrive folders + generates upload link
  → Sales rep shares link with customer

Customer opens link → THIS APP
  → Verifies email via OTP
  → Uploads floor plan files (PDF, PNG, DWG, etc.)
  → Clicks "Submit"
  → Backend creates HubSpot ticket for mapper
```

## Tech Stack

- **Framework:** Vite + React (no TypeScript, no CSS framework)
- **Hosting:** Vercel with custom domain `upload.ubiqisense.com`
- **Backend:** `upload-api` Cloud Function in the `project-orchestrator` repo
- **Auth:** OTP email verification → JWT session tokens (4h expiry)
- **Storage:** Files upload to GDrive via backend proxy (service account)

## Architecture

```
src/
├── App.jsx          ← Single-file app with all screens (auth, upload, success)
├── api.js           ← API client (OTP, upload, complete)
├── main.jsx         ← React entry point
└── components/      ← Empty (all inline in App.jsx currently)
```

### Screens
1. **Auth** — email input → OTP verification
2. **Upload** — drag-and-drop zone, file list with status, upload button
3. **Success** — confirmation message after submission
4. **NotFound** — invalid project code

### API Endpoints (upload-api backend)
- `POST /auth/request-otp` — send OTP to email
- `POST /auth/verify-otp` — verify OTP, returns JWT
- `GET /project/:code` — get project config (name, status)
- `GET /project/:code/files` — list uploaded files
- `POST /project/:code/upload` — upload file (base64 in JSON body)
- `POST /project/:code/complete` — mark upload done, triggers mapping ticket

### Auth Flow
1. User enters email → backend checks if email is in `invitedEmails` array in Firestore
2. OTP sent via SendGrid from `noreply@ubiqisense.com`
3. OTP verified → JWT returned, stored in memory (no localStorage)
4. JWT sent as `Authorization: Bearer {token}` on all subsequent requests

## Conventions

- Inline styles (no CSS files) — color palette in `colors` object at top of App.jsx
- Ubiqisense branding: dark navy header (#1a1a2e), red accent (#e94560)
- Files sent as base64 in JSON (not multipart) — keeps Cloud Function simple
- Project code extracted from URL path: `/p/{5-digit-code}`

## Environment Variables

| Variable | Description |
|---|---|
| `VITE_API_URL` | Upload API backend URL (e.g. `https://upload-api-y32frbh4nq-ew.a.run.app`) |

## Vercel Config

`vercel.json` rewrites `/p/*` routes to `index.html` for SPA routing.

## Related Repos

- **project-orchestrator** — contains the `upload-api` backend (`functions/upload-api/`)
- **MappedIn-placement-tool** — next step after mapping (camera placement)
- **Survey-tool** — later stage (site survey)
