import { useState, useEffect } from 'react';
import { getModels, updateModel } from '../api/client';
import { ServerCog, Power, Loader2, CheckCircle2 } from 'lucide-react';

export default function ModelsPage() {
  const [models, setModels] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const loadModels = async () => {
    try {
      const res = await getModels() as any;
      setModels(res.data || res);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadModels(); }, []);

  const handleToggle = async (model: any) => {
    if (model.isEnabled) return;
    setTogglingId(model.id);
    try {
      await updateModel(model.id, { isEnabled: true });
      await loadModels();
    } catch {
      // ignore
    } finally {
      setTogglingId(null);
    }
  };

  if (loading) {
    return <div className="text-center py-20 text-gray-500">加载中...</div>;
  }

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <ServerCog className="text-gray-500" size={24} />
        <h1 className="text-2xl font-bold text-gray-900">模型管理</h1>
      </div>

      <div className="mb-4 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800">
        当前页面控制分析/生图分别启用哪一个模型；API Key 优先使用用户管理里单独配置的用户 Key，未配置时回落到服务器全局 Key。
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-gray-500 border-b border-gray-200">
              <th className="pb-3 font-medium">模型名称</th>
              <th className="pb-3 font-medium">提供商</th>
              <th className="pb-3 font-medium">类型</th>
              <th className="pb-3 font-medium">接口地址</th>
              <th className="pb-3 font-medium">密钥</th>
              <th className="pb-3 font-medium">单次消耗</th>
              <th className="pb-3 font-medium">状态</th>
              <th className="pb-3 font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {models.length === 0 ? (
              <tr><td colSpan={8} className="py-8 text-center text-gray-400">暂无模型配置</td></tr>
            ) : (
              models.map((m: any) => (
                <tr key={m.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="py-3 font-medium">{m.name}</td>
                  <td className="py-3 text-gray-500">{m.provider}</td>
                  <td className="py-3">
                    <span className={`badge ${m.type === 'vision' ? 'badge-info' : 'badge-success'}`}>
                      {m.type === 'vision' ? '分析' : '生图'}
                    </span>
                  </td>
                  <td className="py-3 text-gray-500 text-xs max-w-[200px] truncate">{m.endpoint}</td>
                  <td className="py-3">
                    <div className="flex flex-col items-start gap-1">
                      <span className={`badge ${m.keyConfigured ? 'badge-success' : 'badge-danger'}`}>
                        {m.keyConfigured ? '已配置' : '未配置'}
                      </span>
                      <span className="text-[11px] text-gray-400">{m.keySource || '环境变量'}</span>
                    </div>
                  </td>
                  <td className="py-3 font-medium">{m.costPerCall}</td>
                  <td className="py-3">
                    <span className={`badge ${m.isEnabled ? 'badge-success' : 'badge-danger'}`}>
                      {m.isEnabled ? '当前使用' : '备用'}
                    </span>
                  </td>
                  <td className="py-3">
                    <button
                      onClick={() => handleToggle(m)}
                      disabled={togglingId === m.id || m.isEnabled}
                      className={`btn text-xs py-1 px-3 ${m.isEnabled ? 'btn-secondary' : 'btn-success'}`}
                    >
                      {togglingId === m.id ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : m.isEnabled ? (
                        <CheckCircle2 size={12} />
                      ) : (
                        <Power size={12} />
                      )}
                      {m.isEnabled ? '当前使用' : '设为当前'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
