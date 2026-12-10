process.env.NODE_ENV = 'test';
process.env.BUSINESS_TIMEZONE = 'Asia/Kolkata';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173';
// Ensure DEV auth in tests (no Entra)
process.env.ENTRA_TENANT_ID = '';
process.env.ENTRA_API_AUDIENCE = '';
process.env.ENTRA_ISSUER = '';
