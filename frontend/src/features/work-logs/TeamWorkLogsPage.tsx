import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Link,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Typography,
  CircularProgress,
} from '@mui/material';
import { apiFetch } from '../../services/api';
import type { Employee, WorkLog, WorkStatus, WorkType } from '../../types/api';

export function TeamWorkLogsPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [workTypeId, setWorkTypeId] = useState('');
  const [statusId, setStatusId] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);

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

  const logs = useQuery({
    queryKey: ['work-logs', from, to, employeeId, workTypeId, statusId, q, page, rowsPerPage],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(page + 1),
        limit: String(rowsPerPage),
        sort: 'workDate',
        order: 'desc',
      });
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      if (employeeId) params.set('employeeId', employeeId);
      if (workTypeId) params.set('workTypeId', workTypeId);
      if (statusId) params.set('statusId', statusId);
      if (q) params.set('q', q);
      return apiFetch<WorkLog[]>(`/work-logs?${params}`);
    },
  });

  return (
    <Stack spacing={2.5}>
      <Box>
        <Typography variant="h4">Team work logs</Typography>
        <Typography color="text.secondary">
          Read-only view of all submitted employee work entries.
        </Typography>
      </Box>

      <Paper sx={{ p: 2 }}>
        <Box
          sx={{
            display: 'grid',
            gap: 1.5,
            gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)', lg: 'repeat(6, 1fr)' },
          }}
        >
          <TextField
            type="date"
            label="From"
            InputLabelProps={{ shrink: true }}
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(0);
            }}
          />
          <TextField
            type="date"
            label="To"
            InputLabelProps={{ shrink: true }}
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(0);
            }}
          />
          <TextField
            select
            label="Employee"
            value={employeeId}
            onChange={(e) => {
              setEmployeeId(e.target.value);
              setPage(0);
            }}
          >
            <MenuItem value="">All</MenuItem>
            {(employees.data || []).map((e) => (
              <MenuItem key={e._id} value={e._id}>
                {e.displayName}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Type"
            value={workTypeId}
            onChange={(e) => {
              setWorkTypeId(e.target.value);
              setPage(0);
            }}
          >
            <MenuItem value="">All</MenuItem>
            {(types.data || []).map((t) => (
              <MenuItem key={t._id} value={t._id}>
                {t.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Status"
            value={statusId}
            onChange={(e) => {
              setStatusId(e.target.value);
              setPage(0);
            }}
          >
            <MenuItem value="">All</MenuItem>
            {(statuses.data || []).map((s) => (
              <MenuItem key={s._id} value={s._id}>
                {s.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(0);
            }}
            placeholder="Description or title"
          />
        </Box>
      </Paper>

      <Paper sx={{ p: 1 }}>
        {logs.isLoading ? (
          <Box sx={{ p: 4, display: 'grid', placeItems: 'center' }}>
            <CircularProgress />
          </Box>
        ) : logs.error ? (
          <Alert severity="error">{(logs.error as Error).message}</Alert>
        ) : (
          <>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Date</TableCell>
                  <TableCell>Employee</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Ticket</TableCell>
                  <TableCell>Description</TableCell>
                  <TableCell align="right">Est.</TableCell>
                  <TableCell align="right">Act.</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(logs.data?.data || []).map((row) => {
                  const emp = typeof row.employeeId === 'object' ? row.employeeId : null;
                  const type = typeof row.workTypeId === 'object' ? row.workTypeId : null;
                  const status = typeof row.statusId === 'object' ? row.statusId : null;
                  return (
                    <TableRow key={row._id} hover>
                      <TableCell>{String(row.workDate).slice(0, 10)}</TableCell>
                      <TableCell>{emp?.displayName || '—'}</TableCell>
                      <TableCell>{type?.name || '—'}</TableCell>
                      <TableCell>{status?.name || '—'}</TableCell>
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
            <TablePagination
              component="div"
              count={Number(logs.data?.meta?.total || 0)}
              page={page}
              onPageChange={(_, p) => setPage(p)}
              rowsPerPage={rowsPerPage}
              onRowsPerPageChange={(e) => {
                setRowsPerPage(parseInt(e.target.value, 10));
                setPage(0);
              }}
              rowsPerPageOptions={[10, 25, 50]}
            />
          </>
        )}
      </Paper>
    </Stack>
  );
}
