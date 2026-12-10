# WorkSphere Backend

API-only Express 5 service for WorkSphere.

## Run

```bash
cp .env.example .env
npm install
npm run seed
npm run dev
```

- API: `http://localhost:5000/api/v1`
- OpenAPI UI: `http://localhost:5000/api/docs`
- Health: `GET /api/v1/health`

## DEV auth

When Entra env vars are empty and `NODE_ENV` is not `production`:

```http
Authorization: Bearer DEV
X-Dev-Role: SUPER_ADMIN
```

## Tests

```bash
npm test
```

Uses MongoDB Memory Server — no external Mongo required for tests.
