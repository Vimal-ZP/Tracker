import { useMemo, useState } from 'react';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Paper,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
  CircularProgress,
} from '@mui/material';
import { apiFetch, downloadPerformanceExport } from '../../services/api';
import { useAuth } from '../auth/AuthContext';
import type { AppraisalSummary, PointCategory, PointEntry } from '../../types/api';

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

function shiftMonth(year: number, month: number, delta: number) {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

export function AppraisalPage() {
  const { employeeId = '' } = useParams();
  const { user } = useAuth();
  const qc = useQueryClient();
  const today = user?.businessDate || '2026-12-01';
  const [period, setPeriod] = useState<'month' | 'quarter'>('month');
  const [year, setYear] = useState(Number(today.slice(0, 4)));
  const [month, setMonth] = useState(Number(today.slice(5, 7)));
  const [quarter, setQuarter] = useState(Math.floor((Number(today.slice(5, 7)) - 1) / 3) + 1);
  const [direction, setDirection] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [correcting, setCorrecting] = useState<PointEntry | null>(null);
  const [correctionType, setCorrectionType] = useState<'adjust' | 'reverse'>('adjust');
  const [newPoints, setNewPoints] = useState('0.5');
  const [newCategoryId, setNewCategoryId] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');

  const categories = useQuery({
    queryKey: ['performance-categories-all'],
    queryFn: async () =>
      (await apiFetch<PointCategory[]>('/performance/categories?includeInactive=true')).data,
  });

  const query = useMemo(() => {
    const params = new URLSearchParams({
      employeeId,
      period,
      year: String(year),
    });
    if (period === 'month') params.set('month', String(month));
    else params.set('quarter', String(quarter));
    if (direction) params.set('direction', direction);
    if (categoryId) params.set('categoryId', categoryId);
    return params.toString();
  }, [employeeId, period, year, month, quarter, direction, categoryId]);

  const summary = useQuery({
    queryKey: ['performance-summary', query],
    queryFn: async () => (await apiFetch<AppraisalSummary>(`/performance/summary?${query}`)).data,
    enabled: Boolean(employeeId),
  });

  const correct = useMutation({
    mutationFn: async () => {
      if (!correcting) return;
      return apiFetch(`/performance/entries/${correcting.id}/corrections`, {
        method: 'POST',
        body: JSON.stringify({
          type: correctionType,
          points: correctionType === 'adjust' ? Number(newPoints) : undefined,
          categoryId: correctionType === 'adjust' ? newCategoryId : undefined,
          reason: correctionReason,
        }),
      });
    },
    onSuccess: async () => {
      setCorrecting(null);
      setCorrectionReason('');
      await qc.invalidateQueries({ queryKey: ['performance-summary'] });
    },
  });

  const move = (delta: number) => {
    if (period === 'month') {
      const next = shiftMonth(year, month, delta);
      setYear(next.year);
      setMonth(next.month);
      return;
    }
    let nextQuarter = quarter + delta;
    let nextYear = year;
    if (nextQuarter < 1) {
      nextQuarter = 4;
      nextYear -= 1;
    }
    if (nextQuarter > 4) {
      nextQuarter = 1;
      nextYear += 1;
    }
    setQuarter(nextQuarter);
    setYear(nextYear);
  };

  const data = summary.data;
  const maxCategory = Math.max(...(data?.byCategory.map((row) => row.points) || [1]), 0.1);

  return (
    <Stack spacing={2.5}>
      <Button component={RouterLink} to="/performance" sx={{ alignSelf: 'flex-start' }}>
        Record points
      </Button>
      {summary.isLoading && <CircularProgress />}
      {summary.error && <Alert severity="error">{(summary.error as Error).message}</Alert>}
      {data && (
        <>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={2}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Avatar>{initials(data.employee.displayName)}</Avatar>
              <Box>
                <Typography variant="h4">{data.employee.displayName}</Typography>
                <Typography color="text.secondary">
                  {data.employee.role?.replace('_', ' ')} · {data.employee.email} · In your scope
                </Typography>
              </Box>
            </Stack>
            <Stack direction="row" spacing={1}>
              <Button
                variant="outlined"
                onClick={() =>
                  void downloadPerformanceExport(Object.fromEntries(new URLSearchParams(query)))
                }
              >
                Export summary
              </Button>
              <Button component={RouterLink} to="/performance" variant="contained">
                Record points
              </Button>
            </Stack>
          </Stack>

          <Stack direction="row" spacing={1} alignItems="center">
            <ToggleButtonGroup
              exclusive
              size="small"
              value={period}
              onChange={(_e, value: 'month' | 'quarter' | null) => value && setPeriod(value)}
            >
              <ToggleButton value="month">Monthly</ToggleButton>
              <ToggleButton value="quarter">Quarterly</ToggleButton>
            </ToggleButtonGroup>
            <Box sx={{ flex: 1 }} />
            <Button onClick={() => move(-1)}>Previous</Button>
            <Typography sx={{ minWidth: 140, textAlign: 'center' }}>{data.period.label}</Typography>
            <Button onClick={() => move(1)}>Next</Button>
          </Stack>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr 1fr' }, gap: 2 }}>
            <Paper sx={{ p: 2 }}>
              <Typography color="success.main" variant="overline">Positive points</Typography>
              <Typography variant="h3">{data.positiveLabel}</Typography>
              <Typography variant="body2" color="text.secondary">{data.positiveCount} entries this period</Typography>
            </Paper>
            <Paper sx={{ p: 2 }}>
              <Typography color="error.main" variant="overline">Negative points</Typography>
              <Typography variant="h3">{data.negativeLabel}</Typography>
              <Typography variant="body2" color="text.secondary">{data.negativeCount} entries · shown as a deduction</Typography>
            </Paper>
            <Paper sx={{ p: 2, bgcolor: 'primary.main', color: 'primary.contrastText' }}>
              <Typography variant="overline">Net points</Typography>
              <Typography variant="h3">{data.netLabel}</Typography>
              <Typography variant="body2">Positives − negatives · by effective date</Typography>
            </Paper>
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1.6fr) minmax(260px, 0.8fr)' }, gap: 2 }}>
            <Paper sx={{ p: 2.5 }}>
              <Typography variant="h6">Point entries</Typography>
              <Typography variant="caption" color="text.secondary">
                Effective dates {data.period.from} to {data.period.to} · newest first
              </Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 2 }}>
                <TextField
                  select
                  size="small"
                  label="Direction"
                  value={direction}
                  onChange={(e) => setDirection(e.target.value)}
                  sx={{ minWidth: 160 }}
                >
                  <MenuItem value="">All directions</MenuItem>
                  <MenuItem value="POSITIVE">Positive</MenuItem>
                  <MenuItem value="NEGATIVE">Negative</MenuItem>
                </TextField>
                <TextField
                  select
                  size="small"
                  label="Category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  sx={{ minWidth: 220 }}
                >
                  <MenuItem value="">All categories</MenuItem>
                  {(categories.data || []).map((item) => (
                    <MenuItem key={item._id} value={item._id}>
                      {item.name}
                    </MenuItem>
                  ))}
                </TextField>
                <Button
                  onClick={() => {
                    setDirection('');
                    setCategoryId('');
                  }}
                >
                  Clear filters
                </Button>
              </Stack>
              <Stack spacing={2} sx={{ mt: 2 }}>
                {data.entries.map((entry) => (
                  <Box key={entry.id}>
                    <Stack direction="row" spacing={1} alignItems="flex-start">
                      <Typography
                        sx={{ width: 64, fontWeight: 700, color: entry.direction === 'NEGATIVE' ? 'error.main' : 'success.main' }}
                      >
                        {entry.pointsLabel}
                      </Typography>
                      <Box sx={{ flex: 1 }}>
                        <Typography>{entry.reason}</Typography>
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.5 }} flexWrap="wrap" useFlexGap>
                          <Chip size="small" label={entry.category.name} />
                          <Typography variant="caption" color="text.secondary">
                            Eff {entry.effectiveDate} · recorded {entry.recordedLabel}
                          </Typography>
                          {entry.late && <Chip size="small" color="warning" label="Late entry" />}
                          {entry.corrected && !entry.reversed && (
                            <Chip size="small" label={`Corrected · was ${entry.originalPointsLabel}`} />
                          )}
                          {entry.reversed && <Chip size="small" color="default" label="Reversed" />}
                        </Stack>
                        <Typography variant="caption" color="text.secondary">
                          {entry.recordedBy.displayName} · {entry.publicId}
                        </Typography>
                      </Box>
                      <Button
                        size="small"
                        disabled={entry.reversed}
                        onClick={() => {
                          setCorrecting(entry);
                          setCorrectionType('adjust');
                          setNewPoints(String(entry.points || 0.5));
                          setNewCategoryId(entry.category.id);
                          setCorrectionReason('');
                        }}
                      >
                        Correct
                      </Button>
                    </Stack>
                  </Box>
                ))}
                {data.entries.length === 0 && (
                  <Typography color="text.secondary">No entries in this period.</Typography>
                )}
              </Stack>
              <Typography sx={{ mt: 2 }} variant="body2">
                Positive {data.positiveLabel} · Negative {data.negativeLabel} · Net {data.netLabel}
              </Typography>
            </Paper>

            <Stack spacing={2}>
              <Paper sx={{ p: 2.5 }}>
                <Typography variant="h6">By category</Typography>
                <Typography variant="caption" color="text.secondary">{data.period.label}</Typography>
                <Stack spacing={1.25} sx={{ mt: 2 }}>
                  {data.byCategory.map((row) => (
                    <Box key={row.name}>
                      <Stack direction="row" justifyContent="space-between">
                        <Typography variant="body2">{row.name}</Typography>
                        <Typography variant="body2" color={row.direction === 'NEGATIVE' ? 'error.main' : 'success.main'}>
                          {row.label}
                        </Typography>
                      </Stack>
                      <Box sx={{ mt: 0.5, height: 8, bgcolor: 'action.hover', borderRadius: 99 }}>
                        <Box
                          sx={{
                            width: `${Math.max(8, Math.round((row.points / maxCategory) * 100))}%`,
                            height: '100%',
                            borderRadius: 99,
                            bgcolor: row.direction === 'NEGATIVE' ? 'error.main' : 'success.main',
                          }}
                        />
                      </Box>
                    </Box>
                  ))}
                </Stack>
              </Paper>
              <Paper sx={{ p: 2.5 }}>
                <Typography variant="h6">How the numbers work</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  Net = positive − negative. Negative values are entered as magnitudes with a Negative direction.
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  Entries group by effective date. An entry recorded late still lands in its effective month.
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  The recorded timestamp is immutable, so late entries stay distinguishable.
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  Correcting never overwrites — the original stays in the audit history.
                </Typography>
              </Paper>
            </Stack>
          </Box>
        </>
      )}

      <Dialog open={Boolean(correcting)} onClose={() => setCorrecting(null)} fullWidth maxWidth="sm">
        <DialogTitle>Correct entry</DialogTitle>
        <DialogContent>
          {correcting && (
            <Stack spacing={2} sx={{ mt: 1 }}>
              <Alert severity="info">
                Original entry {correcting.direction === 'NEGATIVE' ? 'Negative' : 'Positive'} · {correcting.publicId}. “{correcting.reason}” Recorded by {correcting.recordedBy.displayName} · {correcting.recordedLabel}. Kept permanently in the audit history.
              </Alert>
              <ToggleButtonGroup
                exclusive
                value={correctionType}
                onChange={(_e, value: 'adjust' | 'reverse' | null) => value && setCorrectionType(value)}
              >
                <ToggleButton value="adjust">Adjust value</ToggleButton>
                <ToggleButton value="reverse">Reverse entry</ToggleButton>
              </ToggleButtonGroup>
              {correctionType === 'adjust' && (
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                  <TextField
                    label="New value"
                    type="number"
                    value={newPoints}
                    onChange={(e) => setNewPoints(e.target.value)}
                    helperText="Direction stays the same · up to 2 decimal places"
                  />
                  <TextField
                    select
                    label="Category"
                    value={newCategoryId}
                    onChange={(e) => setNewCategoryId(e.target.value)}
                    sx={{ minWidth: 220 }}
                  >
                    {(categories.data || []).filter((item) => item.isActive || item._id === correcting.category.id).map((item) => (
                      <MenuItem key={item._id} value={item._id}>
                        {item.name}
                      </MenuItem>
                    ))}
                  </TextField>
                </Stack>
              )}
              <TextField
                required
                multiline
                minRows={3}
                label="Correction reason"
                value={correctionReason}
                onChange={(e) => setCorrectionReason(e.target.value)}
              />
              <Typography variant="body2" color="text.secondary">
                Applied by {user?.displayName}. The original entry and this correction both remain visible.
              </Typography>
              {correct.error && <Alert severity="error">{(correct.error as Error).message}</Alert>}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCorrecting(null)}>Cancel</Button>
          <Button variant="contained" disabled={correct.isPending || correctionReason.trim().length < 10} onClick={() => correct.mutate()}>
            Apply correction
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
