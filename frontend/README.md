# WorkSphere Frontend

React 19 + Vite + MUI client for WorkSphere.

## Run

```bash
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`.

## Auth

- **Entra:** set `VITE_ENTRA_*` variables and use Sign in with Microsoft.
- **DEV:** leave Entra empty and use Continue with DEV auth (talks to backend `Bearer DEV`).

## Build

```bash
npm run build
```

Static output is written to `dist/`. The backend does not serve these files.
