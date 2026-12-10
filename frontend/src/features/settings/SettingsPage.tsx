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
import type { WorkStatus, WorkType } from '../../types/api';

type Settings = {
  businessTimezone: string;
  weekStart: 'monday' | 'sunday';
  maxEffortHours: number;
  azdoOrganizationUrl: string;
  azdoProjects: string[];
  azdoAuthMode: 'pat' | 'entra';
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
          <Button type="submit" variant="contained" disabled={saveSettings.isPending}>
            Save settings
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
