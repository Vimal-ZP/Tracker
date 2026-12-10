import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function optional(name: string, fallback = ''): string {
  return process.env[name]?.trim() || fallback;
}

function requiredInProduction(name: string, value: string): string {
  if (process.env.NODE_ENV === 'production' && !value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const entraTenantId = optional('ENTRA_TENANT_ID');
const entraAudience = optional('ENTRA_API_AUDIENCE');
const entraIssuer = optional('ENTRA_ISSUER');

export const env = {
  nodeEnv: optional('NODE_ENV', 'development'),
  port: Number(optional('PORT', '5000')),
  mongodbUri: optional('MONGODB_URI', 'mongodb://127.0.0.1:27017/worksphere'),
  frontendOrigin: optional('FRONTEND_ORIGIN', 'http://localhost:5173'),
  businessTimezone: optional('BUSINESS_TIMEZONE', 'Asia/Kolkata'),
  weekStart: optional('WEEK_START', 'monday').toLowerCase(),
  maxEffortHours: Number(optional('MAX_EFFORT_HOURS', '24')),
  entra: {
    tenantId: entraTenantId,
    audience: entraAudience,
    issuer: entraIssuer,
  },
  azdo: {
    organizationUrl: optional('AZDO_ORGANIZATION_URL'),
    projects: optional('AZDO_PROJECTS')
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean),
    authMode: optional('AZDO_AUTH_MODE', 'pat') as 'pat' | 'entra',
    pat: optional('AZDO_PAT'),
    cacheTtlSeconds: Number(optional('AZDO_CACHE_TTL_SECONDS', '60')),
  },
};

export function isDevAuthEnabled(): boolean {
  if (env.nodeEnv === 'production') return false;
  return !env.entra.tenantId || !env.entra.audience;
}

export function assertProductionConfig(): void {
  if (env.nodeEnv !== 'production') return;
  requiredInProduction('MONGODB_URI', env.mongodbUri);
  requiredInProduction('ENTRA_TENANT_ID', env.entra.tenantId);
  requiredInProduction('ENTRA_API_AUDIENCE', env.entra.audience);
  requiredInProduction('FRONTEND_ORIGIN', env.frontendOrigin);
}
