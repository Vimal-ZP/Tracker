import { Link as RouterLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Box, Chip, CircularProgress, Paper, Stack, Typography } from '@mui/material';
import { apiFetch } from '../../services/api';
import type { PointEntry } from '../../types/api';

export function PointActivityPage() {
  const activity = useQuery({
    queryKey: ['performance-activity'],
    queryFn: async () => (await apiFetch<PointEntry[]>('/performance/entries?limit=100')).data,
  });

  return (
    <Stack spacing={2}>
      <Box>
        <Typography variant="h4">Appraisal activity</Typography>
        <Typography color="text.secondary">Newest entries across employees in your scope.</Typography>
      </Box>
      <Paper sx={{ p: 2.5 }}>
        {activity.isLoading && <CircularProgress size={22} />}
        <Stack spacing={1.5}>
          {(activity.data || []).map((entry) => (
            <Stack
              key={entry.id}
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1}
              alignItems={{ sm: 'center' }}
              component={RouterLink}
              to={`/performance/${entry.employee.id}`}
              sx={{ textDecoration: 'none', color: 'inherit' }}
            >
              <Typography sx={{ width: 64, fontWeight: 700, color: entry.direction === 'NEGATIVE' ? 'error.main' : 'success.main' }}>
                {entry.pointsLabel}
              </Typography>
              <Typography sx={{ minWidth: 160 }}>{entry.employee.displayName}</Typography>
              <Chip size="small" label={entry.category.name} />
              <Typography sx={{ flex: 1 }}>{entry.reason}</Typography>
              <Typography variant="body2" color="text.secondary">
                {entry.publicId} · {entry.recordedBy.displayName}
              </Typography>
            </Stack>
          ))}
        </Stack>
      </Paper>
    </Stack>
  );
}
