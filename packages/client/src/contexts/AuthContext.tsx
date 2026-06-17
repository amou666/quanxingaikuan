import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { login as apiLogin, register as apiRegister, getMe, unwrapApiData } from '../api/client';
import type { LoginResponse, UserSummary } from '@fashionai/shared';

interface AuthContextType {
  user: UserSummary | null;
  loading: boolean;
  login: (account: string, password: string) => Promise<void>;
  register: (account: string, password: string, nickname?: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [loading, setLoading] = useState(true);

  // 镜像 state 到 ref：让 callback 始终读到最新值，避免 setState 回调链上的陈旧闭包
  const userRef = useRef<UserSummary | null>(null);
  useEffect(() => { userRef.current = user; }, [user]);

  const refreshUser = useCallback(async () => {
    const token = localStorage.getItem('fashion_token');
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
      const errorInfo = err as { statusCode?: number; status?: number; code?: string; message?: string };
      const status = errorInfo?.statusCode ?? errorInfo?.status;
      if (status === 401 || status === 403) {
        localStorage.removeItem('fashion_token');
        setUser(null);
      } else {
        // eslint-disable-next-line no-console
        console.warn('[AuthContext] 拉取用户信息失败，保留登录状态:', errorInfo?.message);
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
    const { user: userObj, token } = loginData;
    if (token) {
      localStorage.setItem('fashion_token', token);
    }
    setUser(userObj);
  }, []);

  const login = useCallback(async (account: string, password: string) => {
    const res = await apiLogin(account, password);
    persistLogin(unwrapApiData<LoginResponse>(res));
  }, [persistLogin]);

  const register = useCallback(async (account: string, password: string, nickname?: string) => {
    const res = await apiRegister(account, password, nickname);
    persistLogin(unwrapApiData<LoginResponse>(res));
  }, [persistLogin]);

  const logout = useCallback(() => {
    localStorage.removeItem('fashion_token');
    setUser(null);
  }, []);

  const value = useMemo<AuthContextType>(
    () => ({ user, loading, login, register, logout, refreshUser }),
    [user, loading, login, register, logout, refreshUser],
  );

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
