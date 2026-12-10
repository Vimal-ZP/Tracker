import { createTheme } from '@mui/material/styles';

export const theme = createTheme({
  palette: {
    mode: 'light',
    primary: { main: '#0F4C5C', contrastText: '#F7F3EB' },
    secondary: { main: '#E36414' },
    background: { default: '#F3EFE6', paper: '#FFFCF7' },
    text: { primary: '#1C2B2F', secondary: '#5B6B70' },
    success: { main: '#2A9D8F' },
    warning: { main: '#E9C46A' },
    error: { main: '#C1121F' },
  },
  typography: {
    fontFamily: '"DM Sans", "Segoe UI", sans-serif',
    h1: { fontFamily: '"Fraunces", Georgia, serif', fontWeight: 700 },
    h2: { fontFamily: '"Fraunces", Georgia, serif', fontWeight: 700 },
    h3: { fontFamily: '"Fraunces", Georgia, serif', fontWeight: 650 },
    h4: { fontFamily: '"Fraunces", Georgia, serif', fontWeight: 650 },
    h5: { fontFamily: '"Fraunces", Georgia, serif', fontWeight: 600 },
    h6: { fontFamily: '"DM Sans", sans-serif', fontWeight: 600 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  shape: { borderRadius: 10 },
  components: {
    MuiButton: {
      styleOverrides: {
        root: { borderRadius: 8 },
      },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          border: '1px solid rgba(15, 76, 92, 0.08)',
        },
      },
    },
  },
});
