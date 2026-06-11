import { useState, useEffect } from 'react';
import { getUsers, addPoints } from '../api/client';
import { Plus, Search, Loader2 } from 'lucide-react';

export default function UsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [addingId, setAddingId] = useState<string | null>(null);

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
              <th className="pb-3 font-medium">昵称</th>
              <th className="pb-3 font-medium">手机号</th>
              <th className="pb-3 font-medium">积分</th>
              <th className="pb-3 font-medium">冻结</th>
              <th className="pb-3 font-medium">状态</th>
              <th className="pb-3 font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={7} className="py-8 text-center text-gray-400">加载中...</td></tr>
            ) : users.length === 0 ? (
              <tr><td colSpan={7} className="py-8 text-center text-gray-400">暂无用户</td></tr>
            ) : (
              users.map((u: any) => (
                <tr key={u.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-3 text-gray-500">{u.id}</td>
                  <td className="py-3 font-medium">{u.nickname || '-'}</td>
                  <td className="py-3">{u.phone}</td>
                  <td className="py-3 font-medium text-green-600">{u.pointsBalance}</td>
                  <td className="py-3 text-gray-500">{u.frozenPoints}</td>
                  <td className="py-3">
                    <span className={`badge ${u.status === 'active' ? 'badge-success' : 'badge-danger'}`}>
                      {u.status === 'active' ? '正常' : '禁用'}
                    </span>
                  </td>
                  <td className="py-3">
                    <button
                      onClick={() => handleAddPoints(u.id)}
                      disabled={addingId === u.id}
                      className="btn btn-primary text-xs py-1 px-3"
                    >
                      {addingId === u.id ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
                      +100
                    </button>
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
