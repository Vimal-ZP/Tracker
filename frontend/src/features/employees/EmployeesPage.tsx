import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Chip,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
  CircularProgress,
  Switch,
} from '@mui/material';
import { apiFetch } from '../../services/api';
import { useAuth } from '../auth/AuthContext';
import type { Employee, Role } from '../../types/api';

export function EmployeesPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [q, setQ] = useState('');

  const list = useQuery({
    queryKey: ['employees', q],
    queryFn: async () => {
      const params = q ? `?q=${encodeURIComponent(q)}` : '';
      return (await apiFetch<Employee[]>(`/employees${params}`)).data;
    },
  });

  const roleMutation = useMutation({
    mutationFn: async ({ id, role }: { id: string; role: Role }) =>
      apiFetch(`/employees/${id}/role`, { method: 'PATCH', body: JSON.stringify({ role }) }),
    onSuccess: async () => qc.invalidateQueries({ queryKey: ['employees'] }),
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiFetch(`/employees/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive }),
      }),
    onSuccess: async () => qc.invalidateQueries({ queryKey: ['employees'] }),
  });

  const canAssignRoles = user?.role === 'SUPER_ADMIN';
  const canToggleStatus = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN';

  return (
    <Stack spacing={2.5}>
      <Box>
        <Typography variant="h4">Employees</Typography>
        <Typography color="text.secondary">Directory, roles, and active status.</Typography>
      </Box>

      <TextField
        label="Search name or email"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        sx={{ maxWidth: 420 }}
      />

      {(roleMutation.error || statusMutation.error) && (
        <Alert severity="error">
          {(roleMutation.error as Error)?.message || (statusMutation.error as Error)?.message}
        </Alert>
      )}

      <Paper sx={{ p: 1 }}>
        {list.isLoading ? (
          <Box sx={{ p: 4, display: 'grid', placeItems: 'center' }}>
            <CircularProgress />
          </Box>
        ) : list.error ? (
          <Alert severity="error">{(list.error as Error).message}</Alert>
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Email</TableCell>
                <TableCell>Role</TableCell>
                <TableCell>Active</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(list.data || []).map((emp) => (
                <TableRow key={emp._id}>
                  <TableCell>{emp.displayName}</TableCell>
                  <TableCell>{emp.email}</TableCell>
                  <TableCell>
                    {canAssignRoles ? (
                      <TextField
                        select
                        size="small"
                        value={emp.role}
                        onChange={(e) =>
                          roleMutation.mutate({ id: emp._id, role: e.target.value as Role })
                        }
                        sx={{ minWidth: 160 }}
                      >
                        <MenuItem value="BASIC">Basic</MenuItem>
                        <MenuItem value="ADMIN">Admin</MenuItem>
                        <MenuItem value="SUPER_ADMIN">Super Admin</MenuItem>
                      </TextField>
                    ) : (
                      <Chip size="small" label={emp.role.replace('_', ' ')} />
                    )}
                  </TableCell>
                  <TableCell>
                    {canToggleStatus ? (
                      <Switch
                        checked={emp.isActive}
                        onChange={(e) =>
                          statusMutation.mutate({ id: emp._id, isActive: e.target.checked })
                        }
                      />
                    ) : (
                      <Chip
                        size="small"
                        color={emp.isActive ? 'success' : 'default'}
                        label={emp.isActive ? 'Active' : 'Inactive'}
                      />
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Paper>
    </Stack>
  );
}
