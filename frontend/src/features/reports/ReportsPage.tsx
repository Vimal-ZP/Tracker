import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
  CircularProgress,
} from '@mui/material';
import { apiFetch, downloadExport } from '../../services/api';
import type { Employee, WorkStatus, WorkType } from '../../types/api';

type ReportData = {
  periodType?: string;
  period: { from: string; to: string };
  summary: {
    entryCount: number;
    totalEstimatedEffort: number;
    totalActualEffort: number;
    effortVariance: number;
  };
  items: Array<{
    _id: string;
    workDate: string;
    description: string;
    estimatedEffortHours: number;
    actualEffortHours: number;
    employeeId?: { displayName?: string; email?: string };
    workTypeId?: { name?: string };
    statusId?: { name?: string };
    ado?: { workItemId?: number; title?: string };
  }>;
};

export function ReportsPage() {
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [date, setDate] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [workTypeId, setWorkTypeId] = useState('');
  const [statusId, setStatusId] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const employees = useQuery({
    queryKey: ['employees'],
    queryFn: async () => (await apiFetch<Employee[]>('/employees')).data,
  });
  const types = useQuery({
    queryKey: ['work-types'],
    queryFn: async () => (await apiFetch<WorkType[]>('/work-types')).data,
  });
  const statuses = useQuery({
    queryKey: ['work-statuses'],
    queryFn: async () => (await apiFetch<WorkStatus[]>('/work-statuses')).data,
  });

  const report = useQuery({
    queryKey: ['report', period, date, employeeId, workTypeId, statusId],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (date) params.set('date', date);
      if (employeeId) params.set('employeeId', employeeId);
      if (workTypeId) params.set('workTypeId', workTypeId);
      if (statusId) params.set('statusId', statusId);
      return (await apiFetch<ReportData>(`/reports/${period}?${params}`)).data;
    },
  });

  const onExport = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const query: Record<string, string> = { period };
      if (date) query.date = date;
      if (employeeId) query.employeeId = employeeId;
      if (workTypeId) query.workTypeId = workTypeId;
      if (statusId) query.statusId = statusId;
      await downloadExport(query);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  return (
    <Stack spacing={2.5}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
        <Box>
          <Typography variant="h4">Reports</Typography>
          <Typography color="text.secondary">Daily, weekly, and monthly summaries with Excel export.</Typography>
        </Box>
        <Button variant="contained" onClick={() => void onExport()} disabled={exporting}>
          {exporting ? 'Exporting…' : 'Export Excel'}
        </Button>
      </Box>

      {exportError && <Alert severity="error">{exportError}</Alert>}

      <Paper sx={{ px: 1 }}>
        <Tabs value={period} onChange={(_, v) => setPeriod(v)}>
          <Tab value="daily" label="Daily" />
          <Tab value="weekly" label="Weekly" />
          <Tab value="monthly" label="Monthly" />
        </Tabs>
      </Paper>

      <Paper sx={{ p: 2 }}>
        <Box
          sx={{
            display: 'grid',
            gap: 1.5,
            gridTemplateColumns: { xs: '1fr', md: 'repeat(4, 1fr)' },
          }}
        >
          <TextField
            type="date"
            label={period === 'monthly' ? 'Any date in month' : 'Date'}
            InputLabelProps={{ shrink: true }}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <TextField select label="Employee" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
            <MenuItem value="">All</MenuItem>
            {(employees.data || []).map((e) => (
              <MenuItem key={e._id} value={e._id}>
                {e.displayName}
              </MenuItem>
            ))}
          </TextField>
          <TextField select label="Type" value={workTypeId} onChange={(e) => setWorkTypeId(e.target.value)}>
            <MenuItem value="">All</MenuItem>
            {(types.data || []).map((t) => (
              <MenuItem key={t._id} value={t._id}>
                {t.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField select label="Status" value={statusId} onChange={(e) => setStatusId(e.target.value)}>
            <MenuItem value="">All</MenuItem>
            {(statuses.data || []).map((s) => (
              <MenuItem key={s._id} value={s._id}>
                {s.name}
              </MenuItem>
            ))}
          </TextField>
        </Box>
      </Paper>

      {report.isLoading ? (
        <Box sx={{ display: 'grid', placeItems: 'center', py: 6 }}>
          <CircularProgress />
        </Box>
      ) : report.error ? (
        <Alert severity="error">{(report.error as Error).message}</Alert>
      ) : report.data ? (
        <>
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' },
            }}
          >
            {[
              ['Entries', report.data.summary.entryCount],
              ['Estimated hrs', report.data.summary.totalEstimatedEffort],
              ['Actual hrs', report.data.summary.totalActualEffort],
              ['Variance', report.data.summary.effortVariance],
            ].map(([label, value]) => (
              <Paper key={String(label)} sx={{ p: 2 }}>
                <Typography variant="body2" color="text.secondary">
                  {label}
                </Typography>
                <Typography variant="h5">{value}</Typography>
              </Paper>
            ))}
          </Box>
          <Typography color="text.secondary">
            Period {report.data.period.from} → {report.data.period.to}
          </Typography>
          <Paper sx={{ p: 1 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Date</TableCell>
                  <TableCell>Employee</TableCell>
                  <TableCell>Ticket</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Comments</TableCell>
                  <TableCell align="right">Est.</TableCell>
                  <TableCell align="right">Act.</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {report.data.items.map((row) => (
                  <TableRow key={row._id}>
                    <TableCell>{String(row.workDate).slice(0, 10)}</TableCell>
                    <TableCell>{row.employeeId?.displayName || '—'}</TableCell>
                    <TableCell>{row.ado?.workItemId ? `#${row.ado.workItemId}` : '—'}</TableCell>
                    <TableCell>{row.workTypeId?.name || '—'}</TableCell>
                    <TableCell>{row.statusId?.name || '—'}</TableCell>
                    <TableCell>{row.description || row.ado?.title || '—'}</TableCell>
                    <TableCell align="right">{row.estimatedEffortHours}</TableCell>
                    <TableCell align="right">{row.actualEffortHours}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Paper>
        </>
      ) : null}
    </Stack>
  );
}
