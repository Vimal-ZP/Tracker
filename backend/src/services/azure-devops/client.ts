import { env } from '../../config/env.js';
import { getSettings } from '../settingsService.js';
import { AppError } from '../../utils/errors.js';

export type AdoWorkItem = {
  organization: string;
  projectId?: string;
  projectName?: string;
  workItemId: number;
  title: string;
  workItemType?: string;
  state?: string;
  assignedTo?: string;
  url: string;
  snapshotFetchedAt: string;
};

type CacheEntry = { expires: number; value: AdoWorkItem };
const cache = new Map<string, CacheEntry>();

function orgFromUrl(url: string): string {
  try {
    const u = new URL(url);
    const parts = u.pathname.split('/').filter(Boolean);
    return parts[0] || u.host;
  } catch {
    return url;
  }
}

async function getConfig() {
  const settings = await getSettings();
  const organizationUrl = settings.azdoOrganizationUrl || env.azdo.organizationUrl;
  const projects = settings.azdoProjects?.length ? settings.azdoProjects : env.azdo.projects;
  const authMode = settings.azdoAuthMode || env.azdo.authMode;
  return { organizationUrl, projects, authMode };
}

function authHeader(authMode: string): string | null {
  if (authMode === 'pat' && env.azdo.pat) {
    const token = Buffer.from(`:${env.azdo.pat}`).toString('base64');
    return `Basic ${token}`;
  }
  // Entra production path: application would acquire token with AZDO scopes.
  // Not configured in local DEV without secrets.
  return null;
}

export async function checkAdoHealth(): Promise<{
  configured: boolean;
  reachable: boolean;
  message: string;
}> {
  const { organizationUrl, authMode } = await getConfig();
  if (!organizationUrl) {
    return {
      configured: false,
      reachable: false,
      message: 'Azure DevOps organization URL is not configured.',
    };
  }
  const auth = authHeader(authMode);
  if (!auth) {
    return {
      configured: true,
      reachable: false,
      message:
        authMode === 'pat'
          ? 'ADO PAT is not set. Configure AZDO_PAT for local/dev only.'
          : 'Entra ADO auth is not fully configured in this environment.',
    };
  }

  try {
    const res = await fetch(`${organizationUrl.replace(/\/$/, '')}/_apis/projects?api-version=7.1`, {
      headers: { Authorization: auth, Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      return {
        configured: true,
        reachable: false,
        message: `Azure DevOps responded with HTTP ${res.status}.`,
      };
    }
    return { configured: true, reachable: true, message: 'Azure DevOps is reachable.' };
  } catch (err) {
    return {
      configured: true,
      reachable: false,
      message: err instanceof Error ? err.message : 'Azure DevOps connectivity check failed.',
    };
  }
}

export async function listAdoProjects(): Promise<{ id: string; name: string }[]> {
  const { organizationUrl, projects, authMode } = await getConfig();
  if (!organizationUrl) {
    throw new AppError(503, 'ADO_NOT_CONFIGURED', 'Azure DevOps is not configured.');
  }
  const auth = authHeader(authMode);
  if (!auth) {
    // Graceful: return configured project names without live call
    return projects.map((name) => ({ id: name, name }));
  }
  try {
    const res = await fetch(`${organizationUrl.replace(/\/$/, '')}/_apis/projects?api-version=7.1`, {
      headers: { Authorization: auth, Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      throw new AppError(502, 'ADO_ERROR', `Failed to list projects (HTTP ${res.status}).`);
    }
    const body = (await res.json()) as { value?: { id: string; name: string }[] };
    const all = body.value || [];
    if (!projects.length) return all.map((p) => ({ id: p.id, name: p.name }));
    return all.filter((p) => projects.includes(p.name)).map((p) => ({ id: p.id, name: p.name }));
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError(502, 'ADO_ERROR', 'Failed to reach Azure DevOps.');
  }
}

export async function getWorkItem(id: number): Promise<AdoWorkItem> {
  const cacheKey = `wi:${id}`;
  const hit = cache.get(cacheKey);
  if (hit && hit.expires > Date.now()) return hit.value;

  const { organizationUrl, authMode } = await getConfig();
  if (!organizationUrl) {
    throw new AppError(503, 'ADO_NOT_CONFIGURED', 'Azure DevOps is not configured.');
  }
  const auth = authHeader(authMode);
  if (!auth) {
    throw new AppError(
      503,
      'ADO_AUTH_MISSING',
      'Azure DevOps credentials are not available. Work item lookup is unavailable.',
    );
  }

  const base = organizationUrl.replace(/\/$/, '');
  const res = await fetch(
    `${base}/_apis/wit/workitems/${id}?$expand=all&api-version=7.1`,
    {
      headers: { Authorization: auth, Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    },
  );

  if (res.status === 404) {
    throw new AppError(404, 'ADO_NOT_FOUND', `Work item ${id} was not found or is inaccessible.`);
  }
  if (!res.ok) {
    throw new AppError(502, 'ADO_ERROR', `Azure DevOps returned HTTP ${res.status}.`);
  }

  const body = (await res.json()) as {
    id: number;
    fields?: Record<string, unknown>;
    _links?: { html?: { href?: string } };
  };

  const fields = body.fields || {};
  const organization = orgFromUrl(organizationUrl);
  const projectName = String(fields['System.TeamProject'] || '');
  const mapped: AdoWorkItem = {
    organization,
    projectName,
    workItemId: body.id,
    title: String(fields['System.Title'] || ''),
    workItemType: String(fields['System.WorkItemType'] || ''),
    state: String(fields['System.State'] || ''),
    assignedTo: String(
      (fields['System.AssignedTo'] as { displayName?: string } | undefined)?.displayName || '',
    ),
    url:
      body._links?.html?.href ||
      `${base}/${encodeURIComponent(projectName)}/_workitems/edit/${body.id}`,
    snapshotFetchedAt: new Date().toISOString(),
  };

  cache.set(cacheKey, {
    expires: Date.now() + env.azdo.cacheTtlSeconds * 1000,
    value: mapped,
  });
  return mapped;
}

export async function searchWorkItems(query: string): Promise<AdoWorkItem[]> {
  const q = query.trim();
  if (!q) return [];

  // Numeric ID fast-path
  if (/^\d+$/.test(q)) {
    try {
      return [await getWorkItem(Number(q))];
    } catch (err) {
      // Not found → empty results; config/auth/transport errors bubble for graceful UI handling
      if (err instanceof AppError && err.code === 'ADO_NOT_FOUND') {
        return [];
      }
      throw err;
    }
  }

  const { organizationUrl, projects, authMode } = await getConfig();
  if (!organizationUrl) {
    throw new AppError(503, 'ADO_NOT_CONFIGURED', 'Azure DevOps is not configured.');
  }
  const auth = authHeader(authMode);
  if (!auth) {
    throw new AppError(
      503,
      'ADO_AUTH_MISSING',
      'Azure DevOps credentials are not available. Search is unavailable.',
    );
  }

  const projectClause = projects.length
    ? `AND [System.TeamProject] IN (${projects.map((p) => `'${p.replace(/'/g, "''")}'`).join(', ')})`
    : '';
  const wiql = {
    query: `SELECT [System.Id] FROM WorkItems WHERE [System.Title] CONTAINS WORDS '${q.replace(/'/g, "''")}' ${projectClause} ORDER BY [System.ChangedDate] DESC`,
  };

  const base = organizationUrl.replace(/\/$/, '');
  const res = await fetch(`${base}/_apis/wit/wiql?api-version=7.1&$top=20`, {
    method: 'POST',
    headers: {
      Authorization: auth,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(wiql),
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    throw new AppError(502, 'ADO_ERROR', `Azure DevOps search failed (HTTP ${res.status}).`);
  }

  const body = (await res.json()) as { workItems?: { id: number }[] };
  const ids = (body.workItems || []).map((w) => w.id).slice(0, 20);
  const items: AdoWorkItem[] = [];
  for (const id of ids) {
    try {
      items.push(await getWorkItem(id));
    } catch {
      // skip inaccessible
    }
  }
  return items;
}
