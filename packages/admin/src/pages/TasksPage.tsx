import { useState, useEffect } from 'react';
import { getTasks } from '../api/client';
import { FEATURE_CONFIGS } from '@fashionai/shared/src/constants';
import { Filter } from 'lucide-react';

export default function TasksPage() {
  const [tasks, setTasks] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [featureFilter, setFeatureFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const loadTasks = async () => {
    setLoading(true);
    try {
      const params: any = { page, pageSize: 20 };
      if (statusFilter) params.status = statusFilter;
      if (featureFilter) params.feature = featureFilter;
      const res = await getTasks(params) as any;
      const data = res.data || res;
      setTasks(data.items || []);
      setTotal(data.total || 0);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadTasks(); }, [page, statusFilter, featureFilter]);

  const statusOptions = ['', 'queued', 'processing', 'succeeded', 'failed', 'refunded', 'cancelled'];
  const statusLabel: Record<string, string> = {
    queued: '排队中',
    processing: '生成中',
    succeeded: '已完成',
    failed: '失败',
    refunded: '已退还',
    cancelled: '已取消',
  };
  const statusBadge: Record<string, string> = {
    queued: 'badge-warning',
    processing: 'badge-info',
    succeeded: 'badge-success',
    failed: 'badge-danger',
    refunded: 'badge-gray',
    cancelled: 'badge-gray',
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">任务管理</h1>
        <div className="flex items-center gap-2">
          <select
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          >
            <option value="">全部状态</option>
            {statusOptions.filter(Boolean).map((s) => (
              <option key={s} value={s}>{statusLabel[s] || s}</option>
            ))}
          </select>
          <select
            className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            value={featureFilter}
            onChange={(e) => { setFeatureFilter(e.target.value); setPage(1); }}
          >
            <option value="">全部功能</option>
            {FEATURE_CONFIGS.map((f) => (
              <option key={f.key} value={f.key}>{f.label}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500 border-b border-gray-200">
              <th className="pb-3 font-medium">任务编号</th>
              <th className="pb-3 font-medium">用户</th>
              <th className="pb-3 font-medium">功能</th>
              <th className="pb-3 font-medium">品类</th>
              <th className="pb-3 font-medium">状态</th>
              <th className="pb-3 font-medium">积分</th>
              <th className="pb-3 font-medium">模型</th>
              <th className="pb-3 font-medium">时间</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} className="py-8 text-center text-gray-400">加载中...</td></tr>
            ) : tasks.length === 0 ? (
              <tr><td colSpan={8} className="py-8 text-center text-gray-400">暂无任务</td></tr>
            ) : (
              tasks.map((t: any) => {
                const feat = FEATURE_CONFIGS.find((f) => f.key === t.feature);
                return (
                  <tr key={t.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 text-gray-500 font-mono text-xs">{t.id.slice(0, 12)}...</td>
                    <td className="py-3">{t.userId}</td>
                    <td className="py-3">{feat?.label || t.feature}</td>
                    <td className="py-3">{t.category}</td>
                    <td className="py-3">
                      <span className={`badge ${statusBadge[t.status] || 'badge-gray'}`}>
                        {statusLabel[t.status] || t.status}
                      </span>
                    </td>
                    <td className="py-3 font-medium">{t.pointsCost}</td>
                    <td className="py-3 text-gray-500 text-xs">{t.modelUsed || '-'}</td>
                    <td className="py-3 text-gray-500 text-xs">{new Date(t.createdAt).toLocaleString()}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {total > 20 && (
        <div className="flex items-center justify-center gap-2 mt-4">
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} className="btn btn-secondary text-xs">上一页</button>
          <span className="text-sm text-gray-500">第 {page} 页（共 {total} 条）</span>
          <button onClick={() => setPage(p => p + 1)} disabled={tasks.length < 20} className="btn btn-secondary text-xs">下一页</button>
        </div>
      )}
    </div>
  );
}
