import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Loader2, Shirt } from 'lucide-react';

/**
 * 从后端 / axios 错误对象中提取可读文案。
 * 兼容多种形态：
 * - 后端 TransformInterceptor 失败响应：{ code, message, timestamp }
 * - NestJS 默认异常：{ statusCode, message, error }
 * - axios 错误：error.message
 * - 字符串
 */
function extractErrorMessage(err: unknown): string {
  if (!err) return '登录失败，请稍后重试';
  if (typeof err === 'string') return err;
  if (err instanceof Error) {
    const e = err as Error & {
      response?: { data?: { message?: unknown; error?: unknown; code?: unknown } };
      data?: { message?: unknown; error?: unknown; code?: unknown };
      code?: unknown;
    };
    const candidate =
      (typeof e.data?.message === 'string' && e.data.message) ||
      (typeof e.data?.error === 'string' && e.data.error) ||
      (typeof e.response?.data?.message === 'string' && e.response.data.message) ||
      (typeof e.response?.data?.error === 'string' && e.response.data.error) ||
      (typeof e.code === 'string' && e.code) ||
      e.message;
    return candidate || '登录失败，请稍后重试';
  }
  if (typeof err === 'object') {
    const e = err as { message?: unknown; error?: unknown; code?: unknown };
    return (
      (typeof e.message === 'string' && e.message) ||
      (typeof e.error === 'string' && e.error) ||
      (typeof e.code === 'string' && e.code) ||
      JSON.stringify(err)
    );
  }
  return '登录失败，请稍后重试';
}

export default function LoginPage() {
  const { login: ctxLogin, register: ctxRegister, refreshUser: ctxRefreshUser } = useAuth();
  const navigate = useNavigate();
  const showTestLogin = import.meta.env.DEV || import.meta.env.VITE_SHOW_TEST_LOGIN === 'true';
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [account, setAccount] = useState(showTestLogin ? '13800000000' : '');
  const [password, setPassword] = useState(showTestLogin ? '000000' : '');
  const [nickname, setNickname] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    const trimmedAccount = account.trim();
    const trimmedPassword = password.trim();

    if (!trimmedAccount || !trimmedPassword) {
      setError('请输入账号和密码');
      return;
    }
    if (mode === 'register' && trimmedPassword.length < 6) {
      setError('密码至少 6 位');
      return;
    }
    setLoading(true);
    setError('');
    try {
      if (mode === 'register') {
        await ctxRegister(trimmedAccount, trimmedPassword, nickname.trim() || undefined);
      } else {
        await ctxLogin(trimmedAccount, trimmedPassword);
      }
      // login 成功后 refreshUser 确保 localStorage token 写入 + user state 同步
      await ctxRefreshUser();
      // 用 navigate 而非 window.location.assign：保留 React 状态，App.tsx 的 !user 守卫会自然跳转
      navigate('/');
    } catch (err) {
      console.error('[LoginPage] 登录失败:', err);
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-brand-50 to-blue-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md">
        {/* Brand */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-brand-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Shirt size={32} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">FashionAI</h1>
          <p className="text-gray-500 mt-1">AI 服饰改款工作台</p>
        </div>

        <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-medium">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`rounded-lg py-2 transition ${mode === 'login' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'}`}
          >
            账号登录
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`rounded-lg py-2 transition ${mode === 'register' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'}`}
          >
            注册账号
          </button>
        </div>

        {/* Form */}
        <div className="space-y-4">
          {mode === 'register' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                昵称
              </label>
              <input
                type="text"
                className="input"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="可选，例如 老板A"
                disabled={loading}
                autoComplete="nickname"
              />
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              账号
            </label>
            <input
              type="text"
              className="input"
              value={account}
              onChange={(e) => setAccount(e.target.value)}
              placeholder="请输入账号 / 手机号"
              disabled={loading}
              autoComplete="username"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              密码
            </label>
            <input
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="请输入密码"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !loading) handleLogin();
              }}
              disabled={loading}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
            />
          </div>

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </div>
          )}

          <button
            type="button"
            className="btn btn-primary w-full py-3 disabled:cursor-not-allowed disabled:opacity-60"
            onClick={handleLogin}
            disabled={loading}
          >
            {loading ? (
              <span className="inline-flex items-center justify-center gap-2">
                <Loader2 size={16} className="animate-spin" />
                {mode === 'register' ? '注册中...' : '登录中...'}
              </span>
            ) : (
              mode === 'register' ? '注册并进入' : '登录'
            )}
          </button>

          {showTestLogin && (
            <p className="text-xs text-gray-400 text-center mt-4">
              测试账号：13800000000 / 000000。新用户注册自动赠送初始积分。
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
