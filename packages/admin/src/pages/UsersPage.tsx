import { useState, useEffect } from 'react';
import { getUsers, addPoints, updateUser, setUserProviderKey, deleteUserProviderKey } from '../api/client';
import { KeyRound, Plus, Search, Loader2, Save, Trash2 } from 'lucide-react';

export default function UsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [keyDrafts, setKeyDrafts] = useState<Record<string, string>>({});
  const [passwordDrafts, setPasswordDrafts] = useState<Record<string, string>>({});

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await getUsers({ page, pageSize: 20, search: search || undefined }) as any;
      const data = res.data || res;
      setUsers(data.items || []);
      setTotal(data.total || 0);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadUsers(); }, [page, search]);

  const handleAddPoints = async (userId: string) => {
    setAddingId(userId);
    try {
      await addPoints(userId, 100);
      await loadUsers();
    } catch {
      // ignore
    } finally {
      setAddingId(null);
    }
  };

  const handleUpdateUser = async (userId: string, data: any) => {
    setSavingId(userId);
    try {
      await updateUser(userId, data);
      await loadUsers();
    } finally {
      setSavingId(null);
    }
  };

  const handleResetPassword = async (userId: string) => {
    const password = passwordDrafts[userId]?.trim();
    if (!password) return;
    await handleUpdateUser(userId, { password });
    setPasswordDrafts((prev) => ({ ...prev, [userId]: '' }));
  };

  const keyDraftId = (userId: string, provider: string) => `${userId}:${provider}`;
  const handleSaveKey = async (userId: string, provider: string) => {
    const draftKey = keyDraftId(userId, provider);
    const apiKey = keyDrafts[draftKey]?.trim();
    if (!apiKey) return;
    setSavingId(`${userId}:${provider}`);
    try {
      await setUserProviderKey(userId, provider, apiKey);
      setKeyDrafts((prev) => ({ ...prev, [draftKey]: '' }));
      await loadUsers();
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteKey = async (userId: string, provider: string) => {
    setSavingId(`${userId}:${provider}`);
    try {
      await deleteUserProviderKey(userId, provider);
      await loadUsers();
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">用户管理</h1>
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            placeholder="搜索手机号/昵称..."
            className="pl-9 pr-4 py-2 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500 border-b border-gray-200">
              <th className="pb-3 font-medium">ID</th>
              <th className="pb-3 font-medium">账号</th>
              <th className="pb-3 font-medium">昵称</th>
              <th className="pb-3 font-medium">积分</th>
              <th className="pb-3 font-medium">冻结</th>
              <th className="pb-3 font-medium">角色</th>
              <th className="pb-3 font-medium">状态</th>
              <th className="pb-3 font-medium min-w-[420px]">操作 / API Key</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} className="py-8 text-center text-gray-400">加载中...</td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan={8} className="py-8 text-center text-gray-400">暂无用户</td></tr>
            ) : (
              users.map((u: any) => (
                <tr key={u.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-3 text-gray-500">{u.id}</td>
                  <td className="py-3">
                    <div className="font-medium">{u.username || u.phone || `user_${u.id}`}</div>
                    <div className="text-xs text-gray-400">{u.phone || '-'}</div>
                  </td>
                  <td className="py-3">
                    <input
                      className="w-28 rounded-lg border border-gray-200 px-2 py-1 text-xs"
                      defaultValue={u.nickname || ''}
                      placeholder="昵称"
                      onBlur={(event) => {
                        const next = event.target.value.trim();
                        if (next !== (u.nickname || '')) handleUpdateUser(String(u.id), { nickname: next });
                      }}
                    />
                  </td>
                  <td className="py-3 font-medium text-green-600">{u.pointsBalance}</td>
                  <td className="py-3 text-gray-500">{u.frozenPoints}</td>
                  <td className="py-3">
                    <select
                      value={u.role || 'user'}
                      onChange={(event) => handleUpdateUser(String(u.id), { role: event.target.value })}
                      className="rounded-lg border border-gray-200 px-2 py-1 text-xs"
                    >
                      <option value="user">用户</option>
                      <option value="admin">管理员</option>
                    </select>
                  </td>
                  <td className="py-3">
                    <select
                      value={u.status || 'active'}
                      onChange={(event) => handleUpdateUser(String(u.id), { status: event.target.value })}
                      className={`rounded-lg border px-2 py-1 text-xs ${u.status === 'active' ? 'border-green-200 bg-green-50 text-green-700' : 'border-red-200 bg-red-50 text-red-700'}`}
                    >
                      <option value="active">正常</option>
                      <option value="disabled">禁用</option>
                    </select>
                  </td>
                  <td className="py-3 space-y-2">
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => handleAddPoints(u.id)}
                        disabled={addingId === u.id}
                        className="btn btn-primary text-xs py-1 px-3"
                      >
                        {addingId === u.id ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
                        +100
                      </button>
                      <input
                        type="password"
                        value={passwordDrafts[u.id] || ''}
                        onChange={(event) => setPasswordDrafts((prev) => ({ ...prev, [u.id]: event.target.value }))}
                        placeholder="重置密码"
                        className="w-28 rounded-lg border border-gray-200 px-2 py-1 text-xs"
                      />
                      <button
                        onClick={() => handleResetPassword(String(u.id))}
                        disabled={savingId === String(u.id) || !passwordDrafts[u.id]?.trim()}
                        className="btn btn-secondary text-xs py-1 px-2"
                      >
                        <Save size={12} /> 保存密码
                      </button>
                    </div>
                    <div className="grid gap-1">
                      {['apiyi', 'toapis'].map((provider) => {
                        const configured = (u.providerKeys || []).find((item: any) => item.provider === provider);
                        const draftKey = keyDraftId(String(u.id), provider);
                        return (
                          <div key={provider} className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 px-2 py-1">
                            <span className="inline-flex w-14 items-center gap-1 text-xs font-semibold text-slate-600">
                              <KeyRound size={12} /> {provider}
                            </span>
                            <span className="w-24 text-xs text-slate-400">{configured?.apiKeyPreview || '未配置'}</span>
                            <input
                              type="password"
                              value={keyDrafts[draftKey] || ''}
                              onChange={(event) => setKeyDrafts((prev) => ({ ...prev, [draftKey]: event.target.value }))}
                              placeholder="填入用户 API Key"
                              className="min-w-[160px] flex-1 rounded-lg border border-gray-200 px-2 py-1 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveKey(String(u.id), provider)}
                              disabled={savingId === `${u.id}:${provider}` || !keyDrafts[draftKey]?.trim()}
                              className="btn btn-secondary text-xs py-1 px-2"
                            >
                              {savingId === `${u.id}:${provider}` ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                              保存
                            </button>
                            {configured && (
                              <button
                                type="button"
                                onClick={() => handleDeleteKey(String(u.id), provider)}
                                disabled={savingId === `${u.id}:${provider}`}
                                className="btn btn-secondary text-xs py-1 px-2 text-red-600"
                              >
                                <Trash2 size={12} />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {total > 20 && (
        <div className="flex items-center justify-center gap-2 mt-4">
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} className="btn btn-secondary text-xs">上一页</button>
          <span className="text-sm text-gray-500">第 {page} 页</span>
          <button onClick={() => setPage(p => p + 1)} disabled={users.length < 20} className="btn btn-secondary text-xs">下一页</button>
        </div>
      )}
    </div>
  );
}
