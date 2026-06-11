import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { login as apiLogin, getMe, unwrapApiData } from '../api/client';
import type { LoginResponse, UserSummary } from '@fashionai/shared';

interface AuthContextType {
  user: UserSummary | null;
  loading: boolean;
  login: (phone: string, code: string) => Promise<void>;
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
      const status = (err as { statusCode?: number; status?: number })?.statusCode
        ?? (err as { statusCode?: number; status?: number })?.status;
      // 401 已被 axios 拦截器清掉 token
      if (status && status !== 401) {
        // eslint-disable-next-line no-console
        console.warn('[AuthContext] 拉取用户信息失败:', (err as Error)?.message);
      }
      localStorage.removeItem('fashion_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = useCallback(async (phone: string, code: string) => {
    const res = await apiLogin(phone, code);
    const userData = unwrapApiData<LoginResponse>(res);
    if (!userData) throw new Error('登录响应为空');
    const { user: userObj, token } = userData;
    if (token) {
      localStorage.setItem('fashion_token', token);
    }
    setUser(userObj);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('fashion_token');
    setUser(null);
  }, []);

  const value = useMemo<AuthContextType>(
    () => ({ user, loading, login, logout, refreshUser }),
    [user, loading, login, logout, refreshUser],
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
