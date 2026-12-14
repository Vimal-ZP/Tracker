import { FormEvent, useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  MenuItem,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  CircularProgress,
} from '@mui/material';
import { apiFetch } from '../../services/api';
import { useAuth } from '../auth/AuthContext';
import type { Employee, PointCategory, PointDirection, PointEntry } from '../../types/api';

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

export function RecordPointsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [employeeId, setEmployeeId] = useState('');
  const [direction, setDirection] = useState<PointDirection>('POSITIVE');
  const [points, setPoints] = useState('1.0');
  const [categoryId, setCategoryId] = useState('');
  const [effectiveDate, setEffectiveDate] = useState(user?.businessDate || '');
  const [reason, setReason] = useState('');
  const [comments, setComments] = useState('');
  const [saved, setSaved] = useState<string | null>(null);

  const employees = useQuery({
    queryKey: ['performance-employees'],
    queryFn: async () => (await apiFetch<Employee[]>('/performance/employees')).data,
  });
  const categories = useQuery({
    queryKey: ['performance-categories'],
    queryFn: async () => (await apiFetch<PointCategory[]>('/performance/categories')).data,
  });
  const recent = useQuery({
    queryKey: ['performance-recent'],
    queryFn: async () =>
      (await apiFetch<PointEntry[]>('/performance/entries?recordedByMe=true&limit=8')).data,
  });

  const selected = useMemo(
    () => (employees.data || []).find((item) => item._id === employeeId),
    [employees.data, employeeId],
  );

  const save = useMutation({
    mutationFn: async () =>
      apiFetch<PointEntry>('/performance/entries', {
        method: 'POST',
        body: JSON.stringify({
          employeeId,
          direction,
          points: Number(points),
          categoryId,
          effectiveDate,
          reason,
          supportingComments: comments,
        }),
      }),
    onSuccess: async (result) => {
      setSaved(`Recorded ${result.data.pointsLabel} for ${result.data.employee.displayName}. The employee is not notified.`);
      setReason('');
      setComments('');
      await qc.invalidateQueries({ queryKey: ['performance-recent'] });
    },
  });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSaved(null);
    save.mutate();
  };

  return (
    <Stack spacing={2.5}>
      <Box>
        <Typography variant="h4">Record performance points</Typography>
        <Typography color="text.secondary" sx={{ maxWidth: 720, mt: 0.5 }}>
          Structured observations that feed monthly and quarterly appraisal discussions. Separate
          from daily work logs — points never affect effort totals or statuses. A point total is an
          input to a review, not an automatic rating.
        </Typography>
      </Box>

      {saved && <Alert severity="success">{saved}</Alert>}
      {save.error && <Alert severity="error">{(save.error as Error).message}</Alert>}

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1.6fr) minmax(280px, 0.8fr)' },
          gap: 2,
        }}
      >
        <Paper component="form" onSubmit={onSubmit} sx={{ p: 2.5 }}>
          <TextField
            select
            fullWidth
            required
            label="Employee"
            value={employeeId}
            onChange={(e) => setEmployeeId(e.target.value)}
            helperText={
              selected
                ? `${selected.role.replace('_', ' ')} · ${selected.email} · In your scope`
                : 'Active employees you are allowed to review'
            }
          >
            {(employees.data || []).map((item) => (
              <MenuItem key={item._id} value={item._id}>
                {item.displayName}
              </MenuItem>
            ))}
          </TextField>

          <Typography variant="subtitle2" sx={{ mt: 2.5, mb: 1 }}>
            Point direction
          </Typography>
          <ToggleButtonGroup
            exclusive
            value={direction}
            onChange={(_e, value: PointDirection | null) => value && setDirection(value)}
          >
            <ToggleButton value="POSITIVE">Positive</ToggleButton>
            <ToggleButton value="NEGATIVE">Negative</ToggleButton>
          </ToggleButtonGroup>
          {direction === 'NEGATIVE' && (
            <Alert severity="warning" sx={{ mt: 1.5 }}>
              Negative points record a concern, not a disciplinary finding. Explain the circumstances
              and the impact. Keep the wording factual and professional — no personal or
              discriminatory language.
            </Alert>
          )}

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mt: 2.5 }}>
            <TextField
              required
              label="Points"
              type="number"
              value={points}
              onChange={(e) => setPoints(e.target.value)}
              inputProps={{ min: 0.1, max: 10, step: 0.01 }}
              helperText="0.1 to 10 · up to 2 decimal places"
              sx={{ flex: 1 }}
            />
            <TextField
              select
              required
              label="Category"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              sx={{ flex: 1 }}
            >
              {(categories.data || []).map((item) => (
                <MenuItem key={item._id} value={item._id}>
                  {item.name}
                </MenuItem>
              ))}
            </TextField>
          </Stack>

          <TextField
            required
            fullWidth
            type="date"
            label="Effective date"
            value={effectiveDate}
            onChange={(e) => setEffectiveDate(e.target.value)}
            InputLabelProps={{ shrink: true }}
            inputProps={{ max: user?.businessDate }}
            helperText="The date the issue occurred. Past dates are allowed. Future dates are not."
            sx={{ mt: 2.5 }}
          />
          <TextField
            required
            fullWidth
            multiline
            minRows={3}
            label="Reason / description"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            helperText="At least 10 characters. State what happened and why it matters."
            sx={{ mt: 2.5 }}
          />
          <TextField
            fullWidth
            multiline
            minRows={2}
            label="Supporting comments (optional)"
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            sx={{ mt: 2.5 }}
          />

          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            Recorded by {user?.displayName} · set automatically and cannot be backdated.
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Visible to authorised reviewers only — the employee is not notified.
          </Typography>
          <Button type="submit" variant="contained" sx={{ mt: 2 }} disabled={save.isPending}>
            Record points
          </Button>
        </Paper>

        <Stack spacing={2}>
          <Paper sx={{ p: 2.5 }}>
            <Typography variant="h6">What counts here</Typography>
            <Typography variant="caption" color="text.secondary">
              Pick the best-fit category
            </Typography>
            <Typography variant="subtitle2" color="success.main" sx={{ mt: 2 }}>
              Positive — recognise
            </Typography>
            <Typography variant="body2" color="text.secondary">
              High-quality delivery, ownership of a hard issue, helping teammates, catching a risk
              before it landed, or positive customer feedback.
            </Typography>
            <Typography variant="subtitle2" color="error.main" sx={{ mt: 2 }}>
              Negative — record a concern
            </Typography>
            <Typography variant="body2" color="text.secondary">
              An avoidable mistake with real impact, a repeated process failure, missing updates,
              missed commitments, or quality issues that required rework.
            </Typography>
          </Paper>
          <Paper sx={{ p: 2.5 }}>
            <Typography variant="h6">Categories</Typography>
            <Typography variant="caption" color="text.secondary">
              Managed by Super Admin
            </Typography>
            <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mt: 1.5 }}>
              {(categories.data || []).map((item) => (
                <Chip
                  key={item._id}
                  label={item.name}
                  clickable
                  color={item._id === categoryId ? 'primary' : 'default'}
                  variant={item._id === categoryId ? 'filled' : 'outlined'}
                  onClick={() => setCategoryId(item._id)}
                />
              ))}
            </Stack>
          </Paper>
        </Stack>
      </Box>

      <Paper sx={{ p: 2.5 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Box>
            <Typography variant="h6">Your recent entries</Typography>
            <Typography variant="caption" color="text.secondary">
              Entries you recorded, across employees in your scope
            </Typography>
          </Box>
          <Button component={RouterLink} to="/performance/activity" size="small">
            View all activity
          </Button>
        </Stack>
        {recent.isLoading ? (
          <CircularProgress size={22} sx={{ mt: 2 }} />
        ) : (
          <Stack spacing={1.25} sx={{ mt: 2 }}>
            {(recent.data || []).map((entry) => (
              <Stack
                key={entry.id}
                direction="row"
                spacing={1.5}
                alignItems="center"
                component={RouterLink}
                to={`/performance/${entry.employee.id}`}
                sx={{ textDecoration: 'none', color: 'inherit' }}
              >
                <Typography
                  sx={{ width: 56, fontWeight: 700, color: entry.direction === 'NEGATIVE' ? 'error.main' : 'success.main' }}
                >
                  {entry.pointsLabel}
                </Typography>
                <Avatar sx={{ width: 28, height: 28, fontSize: 12 }}>{initials(entry.employee.displayName)}</Avatar>
                <Typography sx={{ minWidth: 140 }}>{entry.employee.displayName}</Typography>
                <Chip size="small" label={entry.category.name} />
                <Typography variant="body2" color="text.secondary" sx={{ ml: 'auto' }}>
                  Eff {entry.effectiveDate} · recorded {entry.recordedLabel}
                </Typography>
              </Stack>
            ))}
            {recent.data && recent.data.length === 0 && (
              <Typography color="text.secondary">No points recorded yet.</Typography>
            )}
          </Stack>
        )}
      </Paper>
    </Stack>
  );
}
