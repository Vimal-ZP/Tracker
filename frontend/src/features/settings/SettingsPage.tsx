import { FormEvent, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Divider,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
  Chip,
  CircularProgress,
} from '@mui/material';
import { apiFetch } from '../../services/api';
import type { PointCategory, WorkStatus, WorkType } from '../../types/api';

type Settings = {
  businessTimezone: string;
  weekStart: 'monday' | 'sunday';
  maxEffortHours: number;
  azdoOrganizationUrl: string;
  azdoProjects: string[];
  azdoAuthMode: 'pat' | 'entra';
  appraisalPointMin: number;
  appraisalPointMax: number;
  appraisalQuarterMode: 'calendar';
  authMode?: string;
};

export function SettingsPage() {
  const qc = useQueryClient();
  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: async () => (await apiFetch<Settings>('/settings')).data,
  });
  const typesQuery = useQuery({
    queryKey: ['work-types-all'],
    queryFn: async () =>
      (await apiFetch<WorkType[]>('/work-types?includeInactive=true')).data,
  });
  const statusesQuery = useQuery({
    queryKey: ['work-statuses-all'],
    queryFn: async () =>
      (await apiFetch<WorkStatus[]>('/work-statuses?includeInactive=true')).data,
  });
  const adoHealth = useQuery({
    queryKey: ['ado-health'],
    queryFn: async () =>
      (
        await apiFetch<{ configured: boolean; reachable: boolean; message: string }>(
          '/integrations/azure-devops/health',
        )
      ).data,
  });

  const [form, setForm] = useState<Settings | null>(null);
  const categoriesQuery = useQuery({
    queryKey: ['performance-categories-settings'],
    queryFn: async () =>
      (await apiFetch<PointCategory[]>('/performance/categories?includeInactive=true')).data,
  });
  const [newCategory, setNewCategory] = useState('');
  const [newType, setNewType] = useState('');
  const [newStatus, setNewStatus] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (settingsQuery.data) setForm(settingsQuery.data);
  }, [settingsQuery.data]);

  const saveSettings = useMutation({
    mutationFn: async () =>
      apiFetch('/settings', { method: 'PATCH', body: JSON.stringify(form) }),
    onSuccess: async () => {
      setMessage('Settings saved.');
      await qc.invalidateQueries({ queryKey: ['settings'] });
    },
  });

  const addCategory = useMutation({
    mutationFn: async () =>
      apiFetch('/performance/categories', {
        method: 'POST',
        body: JSON.stringify({ name: newCategory, isActive: true }),
      }),
    onSuccess: async () => {
      setNewCategory('');
      await qc.invalidateQueries({ queryKey: ['performance-categories-settings'] });
      await qc.invalidateQueries({ queryKey: ['performance-categories'] });
    },
  });

  const reorderCategory = async (from: number, to: number) => {
    const list = [...(categoriesQuery.data || [])];
    const [item] = list.splice(from, 1);
    if (!item) return;
    list.splice(to, 0, item);
    await Promise.all(
      list.map((category, index) =>
        apiFetch(`/performance/categories/${category._id}`, {
          method: 'PATCH',
          body: JSON.stringify({ displayOrder: index + 1 }),
        }),
      ),
    );
    await qc.invalidateQueries({ queryKey: ['performance-categories-settings'] });
    await qc.invalidateQueries({ queryKey: ['performance-categories'] });
  };

  const toggleCategory = useMutation({
    mutationFn: async (item: PointCategory) =>
      apiFetch(`/performance/categories/${item._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !item.isActive }),
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['performance-categories-settings'] });
      await qc.invalidateQueries({ queryKey: ['performance-categories'] });
    },
  });

  const addType = useMutation({
    mutationFn: async () =>
      apiFetch('/work-types', {
        method: 'POST',
        body: JSON.stringify({ name: newType, isActive: true, displayOrder: 99 }),
      }),
    onSuccess: async () => {
      setNewType('');
      await qc.invalidateQueries({ queryKey: ['work-types-all'] });
      await qc.invalidateQueries({ queryKey: ['work-types'] });
    },
  });

  const addStatus = useMutation({
    mutationFn: async () =>
      apiFetch('/work-statuses', {
        method: 'POST',
        body: JSON.stringify({ name: newStatus, isActive: true, displayOrder: 99 }),
      }),
    onSuccess: async () => {
      setNewStatus('');
      await qc.invalidateQueries({ queryKey: ['work-statuses-all'] });
      await qc.invalidateQueries({ queryKey: ['work-statuses'] });
    },
  });

  const toggleType = useMutation({
    mutationFn: async (item: WorkType) =>
      apiFetch(`/work-types/${item._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !item.isActive }),
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['work-types-all'] });
      await qc.invalidateQueries({ queryKey: ['work-types'] });
    },
  });

  const toggleStatus = useMutation({
    mutationFn: async (item: WorkStatus) =>
      apiFetch(`/work-statuses/${item._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !item.isActive }),
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['work-statuses-all'] });
      await qc.invalidateQueries({ queryKey: ['work-statuses'] });
    },
  });

  if (settingsQuery.isLoading || !form) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', py: 6 }}>
        <CircularProgress />
      </Box>
    );
  }

  const onSave = (e: FormEvent) => {
    e.preventDefault();
    saveSettings.mutate();
  };

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4">Settings</Typography>
        <Typography color="text.secondary">
          Super Admin configuration for timezone, catalog, and Azure DevOps.
        </Typography>
      </Box>

      {message && <Alert severity="success">{message}</Alert>}
      {saveSettings.error && (
        <Alert severity="error">{(saveSettings.error as Error).message}</Alert>
      )}

      <Paper sx={{ p: 2.5 }} component="form" onSubmit={onSave}>
        <Typography variant="h6" sx={{ mb: 2 }}>
          Application
        </Typography>
        <Stack spacing={2}>
          <TextField
            label="Business timezone"
            value={form.businessTimezone}
            onChange={(e) => setForm({ ...form, businessTimezone: e.target.value })}
            helperText="Default Asia/Kolkata. Determines the current work date."
          />
          <TextField
            select
            label="Week starts on"
            value={form.weekStart}
            onChange={(e) =>
              setForm({ ...form, weekStart: e.target.value as 'monday' | 'sunday' })
            }
          >
            <MenuItem value="monday">Monday</MenuItem>
            <MenuItem value="sunday">Sunday</MenuItem>
          </TextField>
          <TextField
            type="number"
            label="Max effort hours per entry"
            value={form.maxEffortHours}
            onChange={(e) => setForm({ ...form, maxEffortHours: Number(e.target.value) })}
          />
          <Divider />
          <Typography variant="h6">Azure DevOps</Typography>
          <TextField
            label="Organization URL"
            value={form.azdoOrganizationUrl}
            onChange={(e) => setForm({ ...form, azdoOrganizationUrl: e.target.value })}
            placeholder="https://dev.azure.com/your-org"
          />
          <TextField
            label="Projects (comma-separated)"
            value={(form.azdoProjects || []).join(', ')}
            onChange={(e) =>
              setForm({
                ...form,
                azdoProjects: e.target.value
                  .split(',')
                  .map((p) => p.trim())
                  .filter(Boolean),
              })
            }
          />
          <TextField
            select
            label="ADO auth mode"
            value={form.azdoAuthMode}
            onChange={(e) =>
              setForm({ ...form, azdoAuthMode: e.target.value as 'pat' | 'entra' })
            }
            helperText="PAT is for local/dev only. Production should use Entra. Secrets stay in env vars."
          >
            <MenuItem value="pat">PAT (local/dev)</MenuItem>
            <MenuItem value="entra">Entra (production)</MenuItem>
          </TextField>
          {adoHealth.data && (
            <Alert severity={adoHealth.data.reachable ? 'success' : 'warning'}>
              {adoHealth.data.message}
            </Alert>
          )}
          <Divider />
          <Typography variant="h6">Performance points</Typography>
          <Typography variant="body2" color="text.secondary">
            Calendar quarters are Jan–Mar, Apr–Jun, Jul–Sep, and Oct–Dec. Summaries use the
            effective date. Daily work logs are not affected.
          </Typography>
          <TextField
            type="number"
            label="Minimum points"
            value={form.appraisalPointMin ?? 0.1}
            onChange={(e) => setForm({ ...form, appraisalPointMin: Number(e.target.value) })}
            inputProps={{ min: 0.01, step: 0.01 }}
          />
          <TextField
            type="number"
            label="Maximum points"
            value={form.appraisalPointMax ?? 10}
            onChange={(e) => setForm({ ...form, appraisalPointMax: Number(e.target.value) })}
            inputProps={{ min: 0.01, step: 0.01 }}
          />
          <Button type="submit" variant="contained" disabled={saveSettings.isPending}>
            Save settings
          </Button>
        </Stack>
      </Paper>

      <Paper sx={{ p: 2.5 }}>
        <Typography variant="h6" sx={{ mb: 1 }}>
          Point categories
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          Deactivating a category hides it from new entries. Historical records keep the name they
          were saved with.
        </Typography>
        <Stack spacing={1} sx={{ mb: 2 }}>
          {(categoriesQuery.data || []).map((item, index, list) => (
            <Stack key={item._id} direction="row" spacing={1} alignItems="center">
              <TextField
                size="small"
                defaultValue={item.name}
                key={`${item._id}-${item.name}`}
                onBlur={(e) => {
                  const name = e.target.value.trim();
                  if (name && name !== item.name) {
                    void apiFetch(`/performance/categories/${item._id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ name }),
                    }).then(() => qc.invalidateQueries({ queryKey: ['performance-categories-settings'] }));
                  }
                }}
                sx={{ flex: 1 }}
              />
              <Button size="small" disabled={index === 0} onClick={() => void reorderCategory(index, index - 1)}>
                Up
              </Button>
              <Button
                size="small"
                disabled={index === list.length - 1}
                onClick={() => void reorderCategory(index, index + 1)}
              >
                Down
              </Button>
              <Chip
                label={item.isActive ? 'Active' : 'Hidden'}
                color={item.isActive ? 'primary' : 'default'}
                onClick={() => toggleCategory.mutate(item)}
              />
            </Stack>
          ))}
        </Stack>
        <Stack direction="row" spacing={1}>
          <TextField
            size="small"
            label="New category"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
          />
          <Button
            variant="outlined"
            disabled={!newCategory.trim() || addCategory.isPending}
            onClick={() => addCategory.mutate()}
          >
            Add
          </Button>
        </Stack>
      </Paper>

      <Paper sx={{ p: 2.5 }}>
        <Typography variant="h6" sx={{ mb: 1 }}>
          Work types
        </Typography>
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
          {(typesQuery.data || []).map((t) => (
            <Chip
              key={t._id}
              label={t.name}
              color={t.isActive ? 'primary' : 'default'}
              variant={t.isActive ? 'filled' : 'outlined'}
              onClick={() => toggleType.mutate(t)}
            />
          ))}
        </Stack>
        <Stack direction="row" spacing={1}>
          <TextField
            size="small"
            label="New type"
            value={newType}
            onChange={(e) => setNewType(e.target.value)}
          />
          <Button
            variant="outlined"
            disabled={!newType.trim() || addType.isPending}
            onClick={() => addType.mutate()}
          >
            Add
          </Button>
        </Stack>
      </Paper>

      <Paper sx={{ p: 2.5 }}>
        <Typography variant="h6" sx={{ mb: 1 }}>
          Work statuses
        </Typography>
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
          {(statusesQuery.data || []).map((s) => (
            <Chip
              key={s._id}
              label={s.name}
              color={s.isActive ? 'secondary' : 'default'}
              variant={s.isActive ? 'filled' : 'outlined'}
              onClick={() => toggleStatus.mutate(s)}
            />
          ))}
        </Stack>
        <Stack direction="row" spacing={1}>
          <TextField
            size="small"
            label="New status"
            value={newStatus}
            onChange={(e) => setNewStatus(e.target.value)}
          />
          <Button
            variant="outlined"
            disabled={!newStatus.trim() || addStatus.isPending}
            onClick={() => addStatus.mutate()}
          >
            Add
          </Button>
        </Stack>
      </Paper>
    </Stack>
  );
}
