import { AppSettings, type AppSettingsDocument } from '../models/AppSettings.js';
import { env } from '../config/env.js';

export async function getSettings(): Promise<AppSettingsDocument> {
  let settings = await AppSettings.findOne({ key: 'default' });
  if (!settings) {
    settings = await AppSettings.create({
      key: 'default',
      businessTimezone: env.businessTimezone,
      weekStart: env.weekStart === 'sunday' ? 'sunday' : 'monday',
      maxEffortHours: env.maxEffortHours,
      azdoOrganizationUrl: env.azdo.organizationUrl,
      azdoProjects: env.azdo.projects,
      azdoAuthMode: env.azdo.authMode,
    });
  }
  return settings;
}

export async function updateSettings(
  patch: Partial<{
    businessTimezone: string;
    weekStart: 'monday' | 'sunday';
    maxEffortHours: number;
    azdoOrganizationUrl: string;
    azdoProjects: string[];
    azdoAuthMode: 'pat' | 'entra';
    appraisalPointMin: number;
    appraisalPointMax: number;
    appraisalQuarterMode: 'calendar';
  }>,
): Promise<AppSettingsDocument> {
  const settings = await AppSettings.findOneAndUpdate(
    { key: 'default' },
    { $set: patch },
    { new: true, upsert: true },
  );
  if (!settings) {
    return getSettings();
  }
  return settings;
}

export async function getBusinessTimezone(): Promise<string> {
  const settings = await getSettings();
  return settings.businessTimezone || env.businessTimezone;
}

export async function getMaxEffortHours(): Promise<number> {
  const settings = await getSettings();
  return settings.maxEffortHours || env.maxEffortHours;
}
