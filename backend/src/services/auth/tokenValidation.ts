import * as jose from 'jose';
import { env, isDevAuthEnabled } from '../../config/env.js';
import { AppError } from '../../utils/errors.js';
import type { Role } from '../../models/User.js';

export type TokenIdentity = {
  entraTenantId: string;
  entraObjectId: string;
  email: string;
  displayName: string;
  devRoleHint?: Role;
};

let jwks: ReturnType<typeof jose.createRemoteJWKSet> | null = null;

function getJwks(tenantId: string) {
  if (!jwks) {
    jwks = jose.createRemoteJWKSet(
      new URL(`https://login.microsoftonline.com/${tenantId}/discovery/v2.0/keys`),
    );
  }
  return jwks;
}

export async function validateAccessToken(
  authorizationHeader: string | undefined,
  headers: Record<string, string | string[] | undefined> = {},
): Promise<TokenIdentity> {
  if (!authorizationHeader?.startsWith('Bearer ')) {
    throw new AppError(401, 'UNAUTHORIZED', 'Missing or invalid Authorization header.');
  }

  const token = authorizationHeader.slice('Bearer '.length).trim();
  if (!token) {
    throw new AppError(401, 'UNAUTHORIZED', 'Missing access token.');
  }

  if (isDevAuthEnabled() && (token === 'DEV' || token === 'dev')) {
    const roleHeader = String(headers['x-dev-role'] || 'SUPER_ADMIN').toUpperCase();
    const role: Role =
      roleHeader === 'ADMIN' || roleHeader === 'BASIC' || roleHeader === 'SUPER_ADMIN'
        ? (roleHeader as Role)
        : 'SUPER_ADMIN';
    return {
      entraTenantId: 'dev-tenant',
      entraObjectId: `dev-${role.toLowerCase()}`,
      email: String(headers['x-dev-email'] || `dev.${role.toLowerCase()}@worksphere.local`),
      displayName: String(headers['x-dev-name'] || `DEV ${role.replace('_', ' ')}`),
      devRoleHint: role,
    };
  }

  if (isDevAuthEnabled() && !env.entra.tenantId) {
    throw new AppError(
      401,
      'UNAUTHORIZED',
      'DEV auth is enabled. Use Authorization: Bearer DEV, or configure Entra.',
    );
  }

  try {
    const issuer =
      env.entra.issuer || `https://login.microsoftonline.com/${env.entra.tenantId}/v2.0`;
    const { payload } = await jose.jwtVerify(token, getJwks(env.entra.tenantId), {
      audience: env.entra.audience,
      issuer,
    });

    const tid = String(payload.tid || env.entra.tenantId || '');
    const oid = String(payload.oid || '');
    if (!tid || !oid) {
      throw new AppError(401, 'UNAUTHORIZED', 'Token is missing required identity claims.');
    }
    if (env.entra.tenantId && tid !== env.entra.tenantId) {
      throw new AppError(403, 'FORBIDDEN_TENANT', 'Token tenant is not allowed.');
    }

    const email = String(payload.preferred_username || payload.email || payload.upn || '');
    const displayName = String(payload.name || email || 'Unknown User');

    return {
      entraTenantId: tid,
      entraObjectId: oid,
      email,
      displayName,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(401, 'UNAUTHORIZED', 'Access token validation failed.');
  }
}
