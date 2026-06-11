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
  const { login: ctxLogin, refreshUser: ctxRefreshUser } = useAuth();
  const navigate = useNavigate();
  const [phone, setPhone] = useState('13800000000');
  const [code, setCode] = useState('000000');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    const trimmedPhone = phone.trim();
    const trimmedCode = code.trim();

    if (!trimmedPhone || !trimmedCode) {
      setError('请输入手机号和验证码');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await ctxLogin(trimmedPhone, trimmedCode);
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

        {/* Form */}
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              手机号
            </label>
            <input
              type="tel"
              className="input"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="请输入手机号"
              disabled={loading}
              autoComplete="tel"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              验证码
            </label>
            <input
              type="text"
              className="input"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="请输入验证码"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !loading) handleLogin();
              }}
              disabled={loading}
              autoComplete="one-time-code"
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
                登录中...
              </span>
            ) : (
              '验证码登录'
            )}
          </button>

          <p className="text-xs text-gray-400 text-center mt-4">
            开发版默认验证码为 000000，新用户自动赠送 30 积分。
          </p>
        </div>
      </div>
    </main>
  );
}
