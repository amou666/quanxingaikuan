import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { login as apiLogin, register as apiRegister, getMe, setToken, unwrapApiData } from '../api/client';
import type { LoginResponse, UserSummary } from '@fashionai/shared';

const TOKEN_KEY = 'fashionai_jewelry_token';

interface AuthContextType {
  user: UserSummary | null;
  loading: boolean;
  login: (account: string, password: string) => Promise<void>;
  register: (account: string, password: string, nickname?: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const userRef = useRef<UserSummary | null>(null);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await getMe();
      const data = unwrapApiData<UserSummary>(res);
      setUser(data ?? null);
    } catch (err) {
      const errorInfo = err as { statusCode?: number; status?: number; message?: string };
      const status = errorInfo?.statusCode ?? errorInfo?.status;
      if (status === 401 || status === 403) {
        setToken(null);
        setUser(null);
      } else {
        // eslint-disable-next-line no-console
        console.warn('[JewelryAuthContext] 拉取用户信息失败，保留登录状态:', errorInfo?.message);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const persistLogin = useCallback((loginData: LoginResponse | null | undefined) => {
    if (!loginData) throw new Error('登录响应为空');
    if (loginData.token) setToken(loginData.token);
    setUser(loginData.user);
  }, []);

  const login = useCallback(async (account: string, password: string) => {
    const res = await apiLogin(account, password);
    persistLogin(unwrapApiData<LoginResponse>(res));
  }, [persistLogin]);

  const register = useCallback(async (account: string, password: string, nickname?: string) => {
    const res = await apiRegister(account, password, nickname, 'jewelry');
    persistLogin(unwrapApiData<LoginResponse>(res));
  }, [persistLogin]);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo<AuthContextType>(
    () => ({ user, loading, login, register, logout, refreshUser, refresh: refreshUser }),
    [user, loading, login, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
