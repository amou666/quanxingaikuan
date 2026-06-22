import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Gem, Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const getErrorMessage = (err: any) =>
  err?.message ||
  err?.response?.data?.message ||
  err?.data?.message ||
  '操作失败，请稍后重试';

export function LoginPage() {
  const navigate = useNavigate();
  const { login, register, refreshUser } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [account, setAccount] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const nextAccount = account.trim();
    const nextPassword = password.trim();
    const nextNickname = nickname.trim();
    if (!nextAccount) {
      setError('请输入账号');
      return;
    }
    if (nextPassword.length < 6) {
      setError('密码至少 6 位');
      return;
    }
    if (mode === 'register' && !nextNickname) {
      setError('请输入店铺或设计师昵称');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'register') await register(nextAccount, nextPassword, nextNickname);
      else await login(nextAccount, nextPassword);
      await refreshUser();
      navigate('/', { replace: true });
    } catch (err: any) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = () => {
    setAccount('jewelry_demo');
    setPassword('123456');
    setNickname('首饰老板');
    setError('');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-app-shell px-4 py-10">
      <form
        className="w-full max-w-md rounded-3xl border border-white/70 bg-white/80 p-6 shadow-xl shadow-blue-500/10 backdrop-blur"
        onSubmit={submit}
      >
        <div className="mb-7 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-500/25">
            <Gem size={28} />
          </div>
          <h1 className="text-2xl font-bold text-slate-950">AI首饰改款工作台</h1>
          <p className="mt-2 text-sm text-slate-500">放母款，出系列，挑单款</p>
        </div>

        <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            className={`rounded-lg py-2 text-sm font-semibold transition ${mode === 'login' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'}`}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            登录
          </button>
          <button
            type="button"
            className={`rounded-lg py-2 text-sm font-semibold transition ${mode === 'register' ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-500'}`}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            注册
          </button>
        </div>

        <label className="mb-4 block">
          <span className="mb-1.5 block text-sm font-semibold text-slate-700">账号</span>
          <input
            className="input"
            value={account}
            onChange={(event) => setAccount(event.target.value)}
            placeholder="手机号 / 邮箱 / 用户名"
            autoComplete="username"
            disabled={submitting}
          />
        </label>

        {mode === 'register' && (
          <label className="mb-4 block">
            <span className="mb-1.5 block text-sm font-semibold text-slate-700">昵称</span>
            <input
              className="input"
              value={nickname}
              onChange={(event) => setNickname(event.target.value)}
              placeholder="店铺或设计师昵称"
              autoComplete="nickname"
              disabled={submitting}
            />
          </label>
        )}

        <label className="mb-4 block">
          <span className="mb-1.5 block text-sm font-semibold text-slate-700">密码</span>
          <input
            className="input"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="至少 6 位"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            disabled={submitting}
          />
        </label>

        {error && <div className="mb-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-600">{error}</div>}

        <button className="btn btn-primary h-11 w-full justify-center" disabled={submitting}>
          {submitting && <Loader2 size={17} className="animate-spin" />}
          {submitting ? '处理中...' : mode === 'register' ? '注册首饰账号' : '登录'}
        </button>

        {import.meta.env.DEV && (
          <button
            type="button"
            className="mt-3 w-full text-center text-xs font-medium text-slate-400 hover:text-blue-600"
            onClick={fillDemo}
            disabled={submitting}
          >
            填入本地测试账号
          </button>
        )}
      </form>
    </div>
  );
}
