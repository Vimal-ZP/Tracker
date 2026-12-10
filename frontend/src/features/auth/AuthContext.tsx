import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { PublicClientApplication, type AccountInfo, type Configuration } from '@azure/msal-browser';
import { MsalProvider } from '@azure/msal-react';
import { apiFetch, setAuthProviders } from '../../services/api';
import type { Role, UserProfile } from '../../types/api';

const entraConfigured = Boolean(
  import.meta.env.VITE_ENTRA_CLIENT_ID && import.meta.env.VITE_ENTRA_TENANT_ID,
);
const devAuthAllowed = import.meta.env.VITE_DEV_AUTH !== 'false';

const msalConfig: Configuration = {
  auth: {
    clientId: import.meta.env.VITE_ENTRA_CLIENT_ID || '00000000-0000-0000-0000-000000000000',
    authority:
      import.meta.env.VITE_ENTRA_AUTHORITY ||
      `https://login.microsoftonline.com/${import.meta.env.VITE_ENTRA_TENANT_ID || 'common'}`,
    redirectUri: window.location.origin,
  },
  cache: { cacheLocation: 'localStorage' },
};

const msalInstance = new PublicClientApplication(msalConfig);

type AuthContextValue = {
  user: UserProfile | null;
  loading: boolean;
  error: string | null;
  entraConfigured: boolean;
  devAuthAllowed: boolean;
  signInWithMicrosoft: () => Promise<void>;
  signInDev: (role?: Role) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [devRole, setDevRole] = useState<Role>(
    (localStorage.getItem('ws_dev_role') as Role) || 'SUPER_ADMIN',
  );

  useEffect(() => {
    msalInstance.initialize().then(() => {
      const accounts = msalInstance.getAllAccounts();
      if (accounts[0]) setAccount(accounts[0]);
      setReady(true);
    });
  }, []);

  const getToken = useCallback(async () => {
    if (entraConfigured && account) {
      const result = await msalInstance.acquireTokenSilent({
        account,
        scopes: [import.meta.env.VITE_ENTRA_API_SCOPE || 'User.Read'],
      });
      return result.accessToken;
    }
    if (devAuthAllowed) {
      localStorage.setItem('ws_dev_token', 'DEV');
      localStorage.setItem('ws_dev_role', devRole);
      return 'DEV';
    }
    return null;
  }, [account, devRole]);

  useEffect(() => {
    setAuthProviders(getToken, () => localStorage.getItem('ws_dev_role'));
  }, [getToken]);

  const refreshProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) {
        setUser(null);
        return;
      }
      const { data } = await apiFetch<UserProfile>('/me');
      setUser(data);
    } catch (err) {
      setUser(null);
      setError(err instanceof Error ? err.message : 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    if (!ready) return;
    const hasDev = devAuthAllowed && localStorage.getItem('ws_dev_token');
    if (account || hasDev) {
      void refreshProfile();
    } else {
      setLoading(false);
    }
  }, [ready, account, refreshProfile, devAuthAllowed]);

  const signInWithMicrosoft = useCallback(async () => {
    setError(null);
    const result = await msalInstance.loginPopup({
      scopes: [import.meta.env.VITE_ENTRA_API_SCOPE || 'User.Read'],
    });
    setAccount(result.account);
    localStorage.removeItem('ws_dev_token');
  }, []);

  const signInDev = useCallback(
    async (role: Role = 'SUPER_ADMIN') => {
      setDevRole(role);
      localStorage.setItem('ws_dev_token', 'DEV');
      localStorage.setItem('ws_dev_role', role);
      setAccount(null);
      setLoading(true);
      try {
        setAuthProviders(async () => 'DEV', () => role);
        const { data } = await apiFetch<UserProfile>('/me');
        setUser(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'DEV sign-in failed');
        setUser(null);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const signOut = useCallback(async () => {
    localStorage.removeItem('ws_dev_token');
    localStorage.removeItem('ws_dev_role');
    setUser(null);
    if (account) {
      await msalInstance.logoutPopup({ account });
      setAccount(null);
    }
  }, [account]);

  const value = useMemo(
    () => ({
      user,
      loading,
      error,
      entraConfigured,
      devAuthAllowed,
      signInWithMicrosoft,
      signInDev,
      signOut,
      refreshProfile,
    }),
    [
      user,
      loading,
      error,
      signInWithMicrosoft,
      signInDev,
      signOut,
      refreshProfile,
    ],
  );

  return (
    <MsalProvider instance={msalInstance}>
      <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
    </MsalProvider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
