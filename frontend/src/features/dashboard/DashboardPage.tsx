import { useQuery } from '@tanstack/react-query';
import {
  Box,
  Paper,
  Typography,
  Stack,
  CircularProgress,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@mui/material';
import { apiFetch } from '../../services/api';
import { useAuth } from '../auth/AuthContext';

type DashboardData = {
  entryCount: number;
  totalEstimatedEffort: number;
  totalActualEffort: number;
  effortVariance: number;
  byStatus: { label: string; entries: number }[];
  byType: { label: string; entries: number }[];
  byEmployee: { label: string; entries: number; estimated: number; actual: number }[];
  recent: {
    _id: string;
    description: string;
    actualEffortHours: number;
    employeeId?: { displayName?: string };
    workTypeId?: { name?: string };
    statusId?: { name?: string };
  }[];
  period: { from: string; to: string };
};

function Metric({ label, value, suffix = '' }: { label: string; value: string | number; suffix?: string }) {
  return (
    <Paper sx={{ p: 2.5, height: '100%' }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="h4" sx={{ mt: 0.5 }}>
        {value}
        {suffix && (
          <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 0.5 }}>
            {suffix}
          </Typography>
        )}
      </Typography>
    </Paper>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => {
      const res = await apiFetch<DashboardData>('/dashboard');
      return res.data;
    },
  });

  if (isLoading) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', minHeight: 240 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error || !data) {
    return <Alert severity="error">{(error as Error)?.message || 'Failed to load dashboard'}</Alert>;
  }

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4">Welcome, {user?.displayName.split(' ')[0]}</Typography>
        <Typography color="text.secondary">
          Week overview {data.period.from} → {data.period.to}
        </Typography>
      </Box>

      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(4, 1fr)' },
        }}
      >
        <Metric label="Entries" value={data.entryCount} />
        <Metric label="Estimated effort" value={data.totalEstimatedEffort} suffix="hrs" />
        <Metric label="Actual effort" value={data.totalActualEffort} suffix="hrs" />
        <Metric label="Variance" value={data.effortVariance} suffix="hrs" />
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
        <Paper sx={{ p: 2 }}>
          <Typography variant="h6" sx={{ mb: 1 }}>
            By status
          </Typography>
          {data.byStatus.length === 0 && (
            <Typography color="text.secondary">No entries yet this week.</Typography>
          )}
          {data.byStatus.map((row) => (
            <Stack
              key={row.label}
              direction="row"
              justifyContent="space-between"
              sx={{ py: 0.75, borderBottom: '1px solid rgba(15,76,92,0.06)' }}
            >
              <Typography>{row.label}</Typography>
              <Typography fontWeight={600}>{row.entries}</Typography>
            </Stack>
          ))}
        </Paper>
        <Paper sx={{ p: 2 }}>
          <Typography variant="h6" sx={{ mb: 1 }}>
            By type
          </Typography>
          {data.byType.map((row) => (
            <Stack
              key={row.label}
              direction="row"
              justifyContent="space-between"
              sx={{ py: 0.75, borderBottom: '1px solid rgba(15,76,92,0.06)' }}
            >
              <Typography>{row.label}</Typography>
              <Typography fontWeight={600}>{row.entries}</Typography>
            </Stack>
          ))}
        </Paper>
      </Box>

      {(user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN') && data.byEmployee.length > 0 && (
        <Paper sx={{ p: 2 }}>
          <Typography variant="h6" sx={{ mb: 1 }}>
            Employee summary
          </Typography>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Employee</TableCell>
                <TableCell align="right">Entries</TableCell>
                <TableCell align="right">Estimated</TableCell>
                <TableCell align="right">Actual</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.byEmployee.map((row) => (
                <TableRow key={row.label}>
                  <TableCell>{row.label}</TableCell>
                  <TableCell align="right">{row.entries}</TableCell>
                  <TableCell align="right">{row.estimated}</TableCell>
                  <TableCell align="right">{row.actual}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      )}

      <Paper sx={{ p: 2 }}>
        <Typography variant="h6" sx={{ mb: 1 }}>
          Recent submissions
        </Typography>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Employee</TableCell>
              <TableCell>Type</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Description</TableCell>
              <TableCell align="right">Actual hrs</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {data.recent.map((row) => (
              <TableRow key={row._id}>
                <TableCell>{row.employeeId?.displayName || '—'}</TableCell>
                <TableCell>{row.workTypeId?.name || '—'}</TableCell>
                <TableCell>{row.statusId?.name || '—'}</TableCell>
                <TableCell>{row.description || '—'}</TableCell>
                <TableCell align="right">{row.actualEffortHours}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </Stack>
  );
}
