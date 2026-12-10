import { Box, Button, Stack, Typography, Paper, Alert, MenuItem, TextField } from '@mui/material';
import { Navigate } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from './AuthContext';
import type { Role } from '../../types/api';

export function LoginPage() {
  const { user, loading, entraConfigured, devAuthAllowed, signInWithMicrosoft, signInDev, error } =
    useAuth();
  const [devRole, setDevRole] = useState<Role>('SUPER_ADMIN');

  if (!loading && user) return <Navigate to="/" replace />;

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        px: 2,
        background:
          'radial-gradient(ellipse 80% 60% at 20% 10%, rgba(227,100,20,0.18), transparent 55%), radial-gradient(ellipse 70% 50% at 90% 20%, rgba(15,76,92,0.16), transparent 50%), linear-gradient(160deg, #F7F3EB 0%, #E7EFEF 45%, #F3EFE6 100%)',
      }}
    >
      <Paper
        sx={{
          width: '100%',
          maxWidth: 460,
          p: { xs: 3, sm: 4 },
          animation: 'ws-rise 0.6s ease-out',
          '@keyframes ws-rise': {
            from: { opacity: 0, transform: 'translateY(12px)' },
            to: { opacity: 1, transform: 'translateY(0)' },
          },
        }}
      >
        <Typography variant="h3" sx={{ mb: 0.5 }}>
          WorkSphere
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          Employee Daily Work Tracker — every task, every day, one workspace.
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <Stack spacing={1.5}>
          {entraConfigured && (
            <Button
              variant="contained"
              size="large"
              onClick={() => void signInWithMicrosoft()}
              disabled={loading}
            >
              Sign in with Microsoft
            </Button>
          )}

          {devAuthAllowed && (
            <>
              {!entraConfigured && (
                <Alert severity="info">
                  Entra is not configured. Use DEV sign-in for local demos.
                </Alert>
              )}
              <TextField
                select
                label="DEV role"
                size="small"
                value={devRole}
                onChange={(e) => setDevRole(e.target.value as Role)}
              >
                <MenuItem value="SUPER_ADMIN">Super Admin</MenuItem>
                <MenuItem value="ADMIN">Admin</MenuItem>
                <MenuItem value="BASIC">Basic</MenuItem>
              </TextField>
              <Button
                variant={entraConfigured ? 'outlined' : 'contained'}
                size="large"
                onClick={() => void signInDev(devRole)}
                disabled={loading}
              >
                Continue with DEV auth
              </Button>
            </>
          )}
        </Stack>
      </Paper>
    </Box>
  );
}
