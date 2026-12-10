import { FormEvent, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
  Table,
  TableHead,
  TableRow,
  TableCell,
  TableBody,
  CircularProgress,
  Link,
  Chip,
} from '@mui/material';
import { apiFetch } from '../../services/api';
import { useAuth } from '../auth/AuthContext';
import type { WorkLog, WorkStatus, WorkType } from '../../types/api';

type AdoItem = {
  workItemId: number;
  title: string;
  state?: string;
  workItemType?: string;
  url?: string;
};

export function AddWorkLogPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [workTypeId, setWorkTypeId] = useState('');
  const [statusId, setStatusId] = useState('');
  const [description, setDescription] = useState('');
  const [estimated, setEstimated] = useState('1');
  const [actual, setActual] = useState('1');
  const [eta, setEta] = useState('');
  const [releaseDate, setReleaseDate] = useState('');
  const [adoQuery, setAdoQuery] = useState('');
  const [selectedAdo, setSelectedAdo] = useState<AdoItem | null>(null);
  const [adoMessage, setAdoMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const typesQuery = useQuery({
    queryKey: ['work-types'],
    queryFn: async () => (await apiFetch<WorkType[]>('/work-types')).data,
  });
  const statusesQuery = useQuery({
    queryKey: ['work-statuses'],
    queryFn: async () => (await apiFetch<WorkStatus[]>('/work-statuses')).data,
  });
  const todayLogs = useQuery({
    queryKey: ['work-logs-today', user?.id, user?.businessDate],
    queryFn: async () => {
      const res = await apiFetch<WorkLog[]>(
        `/work-logs?employeeId=${user!.id}&from=${user!.businessDate}&to=${user!.businessDate}&limit=50`,
      );
      return res.data;
    },
    enabled: Boolean(user?.id && user?.businessDate),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const body: Record<string, unknown> = {
        workTypeId,
        statusId,
        description,
        estimatedEffortHours: Number(estimated),
        actualEffortHours: Number(actual),
        idempotencyKey: crypto.randomUUID(),
      };
      if (eta) body.eta = eta;
      if (releaseDate) body.releaseDate = releaseDate;
      if (selectedAdo?.workItemId) body.ado = { workItemId: selectedAdo.workItemId };
      return apiFetch<WorkLog>('/work-logs', { method: 'POST', body: JSON.stringify(body) });
    },
    onSuccess: async () => {
      setSuccess('Work log submitted.');
      setFormError(null);
      setDescription('');
      setEstimated('1');
      setActual('1');
      setEta('');
      setReleaseDate('');
      setSelectedAdo(null);
      setAdoQuery('');
      await qc.invalidateQueries({ queryKey: ['work-logs-today'] });
      await qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err: Error) => {
      setSuccess(null);
      setFormError(err.message);
    },
  });

  const searchAdo = async () => {
    setAdoMessage(null);
    try {
      const res = await apiFetch<AdoItem[]>(
        `/integrations/azure-devops/work-items/search?q=${encodeURIComponent(adoQuery)}`,
      );
      if (res.meta?.adoError) {
        const adoErr = res.meta.adoError as { message?: string };
        setAdoMessage(adoErr.message || 'Azure DevOps unavailable.');
        setSelectedAdo(null);
        return;
      }
      if (!res.data.length) {
        setAdoMessage('No work items found.');
        setSelectedAdo(null);
        return;
      }
      setSelectedAdo(res.data[0]);
      setAdoMessage(null);
    } catch (err) {
      setAdoMessage(err instanceof Error ? err.message : 'ADO search failed');
      setSelectedAdo(null);
    }
  };

  const types = typesQuery.data || [];
  const statuses = statusesQuery.data || [];

  useEffect(() => {
    if (!workTypeId && types[0]) setWorkTypeId(types[0]._id);
    if (!statusId && statuses[0]) setStatusId(statuses[0]._id);
  }, [types, statuses, workTypeId, statusId]);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSuccess(null);
    if (!workTypeId || !statusId) {
      setFormError('Type and status are required.');
      return;
    }
    if (!selectedAdo && !description.trim()) {
      setFormError('Add an ADO work item or a description for non-ticket work.');
      return;
    }
    createMutation.mutate();
  };

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4">Add daily work</Typography>
        <Typography color="text.secondary">
          Submissions are for {user?.businessDate} only and cannot be edited later.
        </Typography>
      </Box>

      <Paper sx={{ p: 2.5 }} component="form" onSubmit={onSubmit}>
        <Stack spacing={2}>
          <TextField
            label="Employee"
            value={`${user?.displayName || ''} (${user?.email || ''})`}
            InputProps={{ readOnly: true }}
          />
          <TextField
            label="Work date"
            value={user?.businessDate || ''}
            InputProps={{ readOnly: true }}
            helperText={`Timezone: ${user?.businessTimezone}`}
          />

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems="flex-start">
            <TextField
              fullWidth
              label="ADO work item search"
              value={adoQuery}
              onChange={(e) => setAdoQuery(e.target.value)}
              placeholder="Work item ID or title keywords"
            />
            <Button variant="outlined" onClick={() => void searchAdo()} sx={{ whiteSpace: 'nowrap' }}>
              Search ADO
            </Button>
            {selectedAdo && (
              <Button color="inherit" onClick={() => setSelectedAdo(null)}>
                Clear
              </Button>
            )}
          </Stack>
          {adoMessage && <Alert severity="warning">{adoMessage}</Alert>}
          {selectedAdo && (
            <Alert severity="success">
              #{selectedAdo.workItemId} — {selectedAdo.title}
              {selectedAdo.state ? ` (${selectedAdo.state})` : ''}
              {selectedAdo.url && (
                <>
                  {' '}
                  <Link href={selectedAdo.url} target="_blank" rel="noreferrer">
                    Open in Azure DevOps
                  </Link>
                </>
              )}
            </Alert>
          )}

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              select
              fullWidth
              required
              label="Type"
              value={workTypeId}
              onChange={(e) => setWorkTypeId(e.target.value)}
            >
              {types.map((t) => (
                <MenuItem key={t._id} value={t._id}>
                  {t.name}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              fullWidth
              required
              label="Status"
              value={statusId}
              onChange={(e) => setStatusId(e.target.value)}
            >
              {statuses.map((s) => (
                <MenuItem key={s._id} value={s._id}>
                  {s.name}
                </MenuItem>
              ))}
            </TextField>
          </Stack>

          <TextField
            label="Description / Comments"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            multiline
            minRows={3}
            helperText="Recommended. Required when no ADO work item is linked."
          />

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              fullWidth
              required
              type="number"
              inputProps={{ min: 0, step: 0.25 }}
              label="Estimated effort (hours)"
              value={estimated}
              onChange={(e) => setEstimated(e.target.value)}
            />
            <TextField
              fullWidth
              required
              type="number"
              inputProps={{ min: 0, step: 0.25 }}
              label="Actual effort (hours)"
              value={actual}
              onChange={(e) => setActual(e.target.value)}
            />
          </Stack>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              fullWidth
              type="date"
              label="ETA"
              InputLabelProps={{ shrink: true }}
              value={eta}
              onChange={(e) => setEta(e.target.value)}
            />
            <TextField
              fullWidth
              type="date"
              label="Release date"
              InputLabelProps={{ shrink: true }}
              value={releaseDate}
              onChange={(e) => setReleaseDate(e.target.value)}
            />
          </Stack>

          {formError && <Alert severity="error">{formError}</Alert>}
          {success && <Alert severity="success">{success}</Alert>}

          <Button type="submit" variant="contained" size="large" disabled={createMutation.isPending}>
            {createMutation.isPending ? 'Submitting…' : 'Submit work log'}
          </Button>
        </Stack>
      </Paper>

      <Paper sx={{ p: 2 }}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
          <Typography variant="h6">Today&apos;s entries</Typography>
          <Chip size="small" label={`${todayLogs.data?.length || 0}`} />
        </Stack>
        {todayLogs.isLoading ? (
          <CircularProgress size={24} />
        ) : !todayLogs.data?.length ? (
          <Typography color="text.secondary">No entries submitted yet today.</Typography>
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Type</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>ADO</TableCell>
                <TableCell>Description</TableCell>
                <TableCell align="right">Est.</TableCell>
                <TableCell align="right">Act.</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {todayLogs.data.map((row) => {
                const type = typeof row.workTypeId === 'object' ? row.workTypeId.name : '';
                const status = typeof row.statusId === 'object' ? row.statusId.name : '';
                return (
                  <TableRow key={row._id}>
                    <TableCell>{type}</TableCell>
                    <TableCell>{status}</TableCell>
                    <TableCell>
                      {row.ado?.workItemId ? (
                        row.ado.url ? (
                          <Link href={row.ado.url} target="_blank" rel="noreferrer">
                            #{row.ado.workItemId}
                          </Link>
                        ) : (
                          `#${row.ado.workItemId}`
                        )
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell>{row.description || row.ado?.title || '—'}</TableCell>
                    <TableCell align="right">{row.estimatedEffortHours}</TableCell>
                    <TableCell align="right">{row.actualEffortHours}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
          Submitted entries are immutable — no edit or delete actions.
        </Typography>
      </Paper>
    </Stack>
  );
}
