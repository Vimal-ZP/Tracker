import { useState } from 'react';
import { Link as RouterLink, Outlet, useLocation, Navigate } from 'react-router-dom';
import {
  AppBar,
  Box,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
  Button,
  Chip,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import DashboardIcon from '@mui/icons-material/SpaceDashboard';
import AddTaskIcon from '@mui/icons-material/AddTask';
import GroupsIcon from '@mui/icons-material/Groups';
import AssessmentIcon from '@mui/icons-material/Assessment';
import StarsIcon from '@mui/icons-material/Stars';
import PeopleIcon from '@mui/icons-material/People';
import SettingsIcon from '@mui/icons-material/Settings';
import { useAuth } from '../features/auth/AuthContext';

const drawerWidth = 248;

export function AppLayout() {
  const { user, loading, signOut } = useAuth();
  const location = useLocation();
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down('md'));
  const [open, setOpen] = useState(false);

  if (loading) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <Typography>Loading WorkSphere…</Typography>
      </Box>
    );
  }

  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;

  const nav = [
    { to: '/', label: 'Dashboard', icon: <DashboardIcon />, roles: null },
    { to: '/work-logs/new', label: 'Add Daily Work', icon: <AddTaskIcon />, roles: null },
    { to: '/work-logs', label: 'Team Work Logs', icon: <GroupsIcon />, roles: null },
    { to: '/reports', label: 'Reports', icon: <AssessmentIcon />, roles: null },
    {
      to: '/performance',
      label: 'Points & Appraisal',
      icon: <StarsIcon />,
      roles: ['SUPER_ADMIN', 'ADMIN'] as const,
    },
    {
      to: '/employees',
      label: 'Employees',
      icon: <PeopleIcon />,
      roles: ['SUPER_ADMIN', 'ADMIN'] as const,
    },
    {
      to: '/settings',
      label: 'Settings',
      icon: <SettingsIcon />,
      roles: ['SUPER_ADMIN'] as const,
    },
  ].filter((item) => !item.roles || item.roles.includes(user.role as never));

  const drawer = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      <Box sx={{ px: 2.5, py: 2.5 }}>
        <Typography variant="h5" sx={{ letterSpacing: '-0.02em' }}>
          WorkSphere
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Every Task. Every Day.
        </Typography>
      </Box>
      <Divider />
      <List sx={{ flex: 1, px: 1, py: 1 }}>
        {nav.map((item) => (
          <ListItemButton
            key={item.to}
            component={RouterLink}
            to={item.to}
            selected={
              item.to === '/performance'
                ? location.pathname.startsWith('/performance')
                : location.pathname === item.to
            }
            onClick={() => setOpen(false)}
            sx={{ borderRadius: 2, mb: 0.5 }}
          >
            <ListItemIcon sx={{ minWidth: 40 }}>{item.icon}</ListItemIcon>
            <ListItemText primary={item.label} />
          </ListItemButton>
        ))}
      </List>
      <Box sx={{ p: 2 }}>
        <Typography variant="subtitle2">{user.displayName}</Typography>
        <Typography variant="caption" color="text.secondary" display="block">
          {user.email}
        </Typography>
        <Chip size="small" label={user.role.replace('_', ' ')} sx={{ mt: 1 }} />
        <Button fullWidth sx={{ mt: 1.5 }} variant="outlined" onClick={() => void signOut()}>
          Sign out
        </Button>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <AppBar
        position="fixed"
        color="inherit"
        sx={{
          width: { md: `calc(100% - ${drawerWidth}px)` },
          ml: { md: `${drawerWidth}px` },
          borderBottom: '1px solid rgba(15,76,92,0.08)',
          bgcolor: 'rgba(255,252,247,0.9)',
          backdropFilter: 'blur(8px)',
        }}
        elevation={0}
      >
        <Toolbar>
          {mobile && (
            <IconButton edge="start" onClick={() => setOpen(true)} sx={{ mr: 1 }}>
              <MenuIcon />
            </IconButton>
          )}
          <Typography variant="h6" sx={{ flexGrow: 1 }}>
            {location.pathname.startsWith('/performance')
              ? 'Points & Appraisal'
              : nav.find((n) => n.to === location.pathname)?.label || 'WorkSphere'}
          </Typography>
          <Chip
            size="small"
            color="primary"
            variant="outlined"
            label={`Business date ${user.businessDate}`}
          />
        </Toolbar>
      </AppBar>

      <Box component="nav" sx={{ width: { md: drawerWidth }, flexShrink: { md: 0 } }}>
        <Drawer
          variant={mobile ? 'temporary' : 'permanent'}
          open={mobile ? open : true}
          onClose={() => setOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            '& .MuiDrawer-paper': {
              width: drawerWidth,
              boxSizing: 'border-box',
              bgcolor: '#FFFCF7',
              borderRight: '1px solid rgba(15,76,92,0.08)',
            },
          }}
        >
          {drawer}
        </Drawer>
      </Box>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          width: { md: `calc(100% - ${drawerWidth}px)` },
          p: { xs: 2, md: 3 },
          mt: 8,
        }}
      >
        <Outlet />
      </Box>
    </Box>
  );
}
