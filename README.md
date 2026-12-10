# WorkSphere

**Employee Daily Work Tracker** — every task, every day, one workspace.

WorkSphere replaces employee-specific Excel workbooks with a centralized daily work-tracking system. Employees sign in with Microsoft Entra ID, submit immutable current-day work logs, associate Azure DevOps work items, and generate daily/weekly/monthly reports with Excel export.

## Architecture

Independent projects in one monorepo (API-only backend; no SSR):

```text
worksphere/
├── frontend/   # React 19 + Vite + MUI + MSAL + TanStack Query
├── backend/    # Express 5 + MongoDB/Mongoose + ExcelJS
└── docs/       # Product specification
```

See [docs/employee-work-tracker-specification.md](docs/employee-work-tracker-specification.md) for the full SRS and design.

## Prerequisites

- Node.js 20+ (22 LTS recommended)
- MongoDB 7+/8+ (local or managed)
- Microsoft Entra app registration (optional for local DEV auth)

## Quick start

```bash
npm install
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# Start MongoDB, then:
npm run seed -w backend
npm run dev -w backend    # http://localhost:5000
npm run dev -w frontend   # http://localhost:5173
```

### DEV authentication

When Entra environment variables are not set, the backend enables **DEV auth bypass** so the app is demoable without Entra:

- Send `Authorization: Bearer DEV` (or omit Entra config and use the frontend DEV sign-in).
- Optional header `X-Dev-Role: SUPER_ADMIN | ADMIN | BASIC` (default `SUPER_ADMIN`).
- Optional header `X-Dev-Email` / `X-Dev-Name` to customize the seeded DEV user.

Do **not** enable DEV auth in production (`NODE_ENV=production` disables it).

## Scripts

| Script | Description |
|--------|-------------|
| `npm run dev:backend` | Start API with hot reload |
| `npm run dev:frontend` | Start Vite dev server |
| `npm run build` | Build backend and frontend |
| `npm test` | Run unit/API tests |
| `npm run seed` | Seed work types, statuses, and optional DEV users |

## Roles

| Role | Capabilities |
|------|----------------|
| Super Admin | Users/roles, types/statuses, settings, ADO config, all reports |
| Admin | All employees and work logs, reports/export |
| Basic | Submit own current-day entries; view/export all work logs and reports |

## Defaults (v1)

- Admin sees all employees
- Basic can view and export all work logs/reports
- Immutable entries (no edit/delete/void)
- Business timezone default `Asia/Kolkata` (configurable)
- No daily cutoff
- Non-ADO work via free-text description
- ADO via backend; PAT only for local/dev; production designed for Entra
- Historical Excel import skipped in v1
- Description/comments recommended, not hard-required

## Security

- Identity and role come from validated tokens + MongoDB — never from client-supplied employee IDs
- Work date is server-derived in the business timezone
- Secrets live in environment variables only (see `.env.example` files)
- No secrets in source control

## License

Internal use.
