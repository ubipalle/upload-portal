# Ubiqisense Upload Portal

## What this is

Customer-facing web app where customers/partners upload floor plan files for a project. Part of the Ubiqisense project orchestration system.

URL pattern: `https://upload.ubiqisense.com/p/{projectCode}` (e.g. `/p/10001`)

## How it fits in the system

```
Deal created in HubSpot
  → Intake Agent creates GDrive folders + generates upload link
  → Sales rep shares link with customer via the manage page

Customer opens link → THIS APP
  → Verifies email via OTP
  → Confirms site address (Google Maps)
  → Defines building/floor structure (creates GDrive subfolders)
  → Uploads floor plan files per floor (PDF, PNG, DWG, etc.)
  → Clicks "Submit"
  → Backend creates HubSpot mapping ticket with full building/floor breakdown
  → Ticket Router picks up closed mapping tickets → next pipeline stage
```

## Tech Stack

- **Framework:** Vite + React (no TypeScript, no CSS framework)
- **Hosting:** Cloud Run (`upload-portal` service, europe-west1)
- **Custom domain:** `upload.ubiqisense.com` (Cloudflare DNS → `ghs.googlehosted.com`)
- **Backend:** `upload-api` Cloud Function in the `project-orchestrator` repo
- **Auth:** OTP email verification → JWT session tokens (4h expiry)
- **Storage:** Files upload to GDrive via backend proxy (service account)
- **Maps:** Google Maps JavaScript API (Places API — new AutocompleteSuggestion) + Maps Static API
- **Container:** Nginx serving static Vite build (multi-stage Dockerfile)

## Architecture

```
src/
├── App.jsx          ← Single-file app with all screens
├── api.js           ← API client (OTP, address, structure, upload, complete)
├── main.jsx         ← React entry point
└── components/      ← Empty (all inline in App.jsx)

public/
├── logo.svg         ← Ubiqisense wordmark (orange, cropped viewBox)

Dockerfile           ← Multi-stage: node build → nginx serve
nginx.conf           ← SPA routing for /p/* paths
cloudbuild.yaml      ← Cloud Build config (passes build args)
scripts/
└── deploy.sh        ← One-command deploy to Cloud Run via Cloud Build
```

### Screens (in order)
1. **Auth** — email input → OTP verification
2. **Address** — Google Maps address search with static map preview (step 1 of 3)
3. **Structure** — define buildings and floors; backend creates GDrive subfolders (step 2 of 3)
4. **Upload** — per-floor drag-and-drop upload zones, building tabs when multiple buildings (step 3 of 3)
5. **Success** — confirmation message after submission
6. **NotFound** — invalid project code

### Screen flow logic (in `handleAuth`)
- If `config.status === 'submitted'` → Success screen
- If `!config.address` → Address screen
- If `!config.buildings || buildings.length === 0` → Structure screen
- Otherwise → Upload screen

### GDrive folder hierarchy created during Structure step
```
Floor Plans/          ← pre-existing, created by intake agent
  {Building name}/    ← created by saveStructure
    {Floor name}/     ← created by saveStructure, folderId stored in Firestore
```
Each floor's `folderId` is stored in Firestore and used directly when uploading files.

### API Endpoints (upload-api backend)
- `POST /auth/request-otp` — send OTP to email
- `POST /auth/verify-otp` — verify OTP, returns JWT
- `GET  /project/:code` — get project config (name, status, address, buildings)
- `POST /project/:code/address` — save Google Maps address
- `POST /project/:code/structure` — save buildings/floors + create GDrive subfolders
- `GET  /project/:code/files` — list all uploaded files (flat, from Firestore)
- `POST /project/:code/upload` — upload file to specific building/floor (base64 in JSON)
- `POST /project/:code/complete` — mark upload done, triggers mapping ticket

Internal endpoints (API key protected, used by intake-agent):
- `POST /internal/projects` — create upload project config in Firestore
- `POST /internal/projects/:code/invite` — add invited email to project

### Firestore document structure (`upload-projects/{code}`)
```json
{
  "projectCode": "10001",
  "siteName": "10001 - Acme Corp",
  "dealId": "12345",
  "projectFolderId": "gdrive-folder-id",
  "invitedEmails": ["user@company.com"],
  "status": "active | submitted",
  "address": {
    "formatted": "Amagerfælledvej 106, 2300 København, Denmark",
    "lat": 55.6658,
    "lng": 12.5913,
    "placeId": "ChIJ...",
    "name": "Amagerfælledvej 106"
  },
  "buildings": [
    {
      "id": "b_...",
      "name": "Main Building",
      "folderId": "gdrive-building-folder-id",
      "floors": [
        {
          "id": "f_...",
          "name": "Ground Floor",
          "folderId": "gdrive-floor-folder-id",
          "files": [
            { "name": "plan.pdf", "fileId": "gdrive-file-id", "uploadedAt": 1234567890 }
          ]
        }
      ]
    }
  ]
}
```

### Auth Flow
1. User enters email → backend checks if email is in `invitedEmails` array in Firestore
2. OTP sent via SendGrid from `noreply@ubiqisense.com`
3. OTP verified → JWT returned, stored in memory (no localStorage)
4. JWT sent as `Authorization: Bearer {token}` on all subsequent requests

### Google Maps integration
- Uses the **new** `AutocompleteSuggestion.fetchAutocompleteSuggestions()` API (not the deprecated `Autocomplete` widget)
- Session tokens (`AutocompleteSessionToken`) are used for billing efficiency — refreshed after each place selection
- Place details fetched via `placePrediction.toPlace().fetchFields()`
- Static map preview via Maps Static API (460×160px, zoom 16)
- API key must be restricted to `https://upload.ubiqisense.com/*` and `http://localhost:5173/*` in Google Cloud Console
- Required APIs on the key: **Maps JavaScript API**, **Places API**, **Maps Static API**

## Conventions

- Inline styles (no CSS files) — color palette in `colors` object at top of App.jsx
- Ubiqisense branding: dark navy header (#1a1a2e), orange logo (#ea5a36), red accent (#e94560)
- Files sent as base64 in JSON (not multipart) — keeps Cloud Function simple
- Project code extracted from URL path: `/p/{5-digit-code}`
- IDs for buildings/floors generated client-side with `uid()` helper (timestamp + random)

## Deployment

### Frontend (this repo)
```bash
export VITE_GOOGLE_MAPS_API_KEY=AIza...
export VITE_API_URL=https://upload-api-y32frbh4nq-ew.a.run.app
./scripts/deploy.sh
```
Builds via Cloud Build, deploys to Cloud Run. Both env vars are baked into the static bundle at build time via `--build-arg` in `cloudbuild.yaml`.

### Backend (project-orchestrator repo)
```bash
./scripts/deploy.sh upload-api
```

### Environment Variables

| Variable | Where | Description |
|---|---|---|
| `VITE_API_URL` | Build arg (cloudbuild.yaml) | Upload API backend URL |
| `VITE_GOOGLE_MAPS_API_KEY` | Build arg (cloudbuild.yaml) | Google Maps API key (baked in at build time) |

Backend env vars (in project-orchestrator `.env`):
| Variable | Description |
|---|---|
| `JWT_SECRET` | Signs upload session tokens |
| `SENDGRID_API_KEY` | OTP email delivery |
| `UPLOAD_API_INTERNAL_KEY` | Protects internal project creation endpoints |
| `HUBSPOT_ACCESS_TOKEN` | HubSpot ticket creation |
| `GDRIVE_ROOT_FOLDER_ID` | GDrive root folder |
| `GOOGLE_SERVICE_ACCOUNT_KEY_JSON` | GDrive service account |

## Managing Invitations

The manage page URL is in the HubSpot deal note created by the intake agent ("🚀 Project Initiated"):

```
https://upload-api-y32frbh4nq-ew.a.run.app/manage/{projectCode}?key={UPLOAD_API_INTERNAL_KEY}
```

This page lists all contacts from the associated HubSpot company and lets you invite them (sends branded email with the upload link).

## Infrastructure

- **GCP Project:** survey-tool-488114
- **Region:** europe-west1
- **Cloud Run service:** upload-portal
- **Cloud Function:** upload-api
- **Firestore collections:** `upload-projects`, `upload-otps`
- **DNS:** Cloudflare CNAME `upload` → `ghs.googlehosted.com` (proxy OFF)
- **CORS origins:** `https://upload.ubiqisense.com`, `https://upload-portal-y32frbh4nq-ew.a.run.app`, `http://localhost:5173`

## Browser Compatibility Note

Brave browser blocks Google Maps scripts by default. Users need to disable Brave Shields for `upload.ubiqisense.com` for the address search to work. This is not something we can fix in code.

## Related Repos

- **project-orchestrator** — contains the `upload-api` backend (`functions/upload-api/`)
- **MappedIn-placement-tool** — next step after mapping (camera placement)
- **Survey-tool** — later stage (site survey)
