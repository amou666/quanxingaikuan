import { Routes, Route, Navigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import AdminLayout from './components/layout/AdminLayout';
import DashboardPage from './pages/DashboardPage';
import UsersPage from './pages/UsersPage';
import TasksPage from './pages/TasksPage';
import ImagesPage from './pages/ImagesPage';
import ModelsPage from './pages/ModelsPage';
import OptionsPage from './pages/OptionsPage';
import FeaturePricingPage from './pages/FeaturePricingPage';
import { getDashboard, login } from './api/client';

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem('fashion_admin_token') || '');
  const showTestLogin = import.meta.env.DEV || import.meta.env.VITE_SHOW_TEST_LOGIN === 'true';
  const [account, setAccount] = useState(showTestLogin ? '13800000000' : '');
  const [password, setPassword] = useState(showTestLogin ? '000000' : '');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const handleAuthFailed = () => setToken('');
    window.addEventListener('fashion_admin_auth_failed', handleAuthFailed);
    return () => window.removeEventListener('fashion_admin_auth_failed', handleAuthFailed);
  }, []);

  useEffect(() => {
    if (!token) return;
    getDashboard().catch(() => {
      localStorage.removeItem('fashion_admin_token');
      setToken('');
    });
  }, [token]);

  const handleLogin = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await login(account.trim(), password.trim()) as any;
      const data = res.data || res;
      if (!data.token) throw new Error('登录结果缺少 token');
      localStorage.setItem('fashion_admin_token', data.token);
      await getDashboard();
      setToken(data.token);
    } catch (err: any) {
      localStorage.removeItem('fashion_admin_token');
      setError(err.message || '登录失败');
    } finally {
      setSubmitting(false);
    }
  };

  if (!token) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center px-4">
        <form onSubmit={handleLogin} className="card w-full max-w-sm space-y-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">FashionAI 管理后台</h1>
            <p className="text-sm text-slate-500 mt-1">使用管理员账号密码登录</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">账号</label>
            <input
              value={account}
              onChange={(event) => setAccount(event.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
              placeholder="请输入管理员账号"
              autoComplete="username"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">密码</label>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
              placeholder="请输入密码"
              autoComplete="current-password"
            />
          </div>
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</div>}
          <button type="submit" disabled={submitting || !account.trim() || !password.trim()} className="btn btn-primary w-full">
            {submitting ? '登录中...' : '登录'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <AdminLayout>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/users" element={<UsersPage />} />
        <Route path="/tasks" element={<TasksPage />} />
        <Route path="/images" element={<ImagesPage />} />
        <Route path="/models" element={<ModelsPage />} />
        <Route path="/options" element={<OptionsPage />} />
        <Route path="/feature-pricing" element={<FeaturePricingPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AdminLayout>
  );
}
