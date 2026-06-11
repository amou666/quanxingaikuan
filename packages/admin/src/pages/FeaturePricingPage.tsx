
import { useEffect, useState } from 'react';
import { Save, Trash2, Plus } from 'lucide-react';
import {
  getFeaturePricing,
  updateFeaturePricing,
  deleteFeaturePricing,
} from '../api/client';

interface FeaturePricingItem {
  id: number;
  featureKey: string;
  displayName: string;
  description: string | null;
  pointsCost: number;
  isEnabled: boolean;
  sortOrder: number;
  updatedBy: string | null;
  updatedAt: string;
}

/**
 * 后台管理：功能积分定价页（用户核心需求 #2）
 *
 * 管理员可调整每个 AI 功能的积分成本（包括 AI 智能分析、换色、改版型、加卖点、
 * 换材质、两款合一、一键出爆款、三视图），并启用/禁用。
 */
export default function FeaturePricingPage() {
  const [items, setItems] = useState<FeaturePricingItem[]>([]);
  const [edits, setEdits] = useState<Record<string, { pointsCost: number; isEnabled: boolean }>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState('');

  const fetchData = async () => {
    setLoading(true);
    try {
      const res: any = await getFeaturePricing();
      const list = (res.data || res) as FeaturePricingItem[];
      setItems(list);
      const initialEdits: Record<string, { pointsCost: number; isEnabled: boolean }> = {};
      for (const item of list) {
        initialEdits[item.featureKey] = { pointsCost: item.pointsCost, isEnabled: item.isEnabled };
      }
      setEdits(initialEdits);
    } catch (e: any) {
      setError(e.message || '加载失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSave = async (featureKey: string) => {
    const edit = edits[featureKey];
    if (!edit) return;
    if (edit.pointsCost < 0 || edit.pointsCost > 10000) {
      setError('积分必须在 0-10000 之间');
      return;
    }
    setSaving(featureKey);
    setError('');
    try {
      await updateFeaturePricing({ featureKey, ...edit });
      await fetchData();
    } catch (e: any) {
      setError(e.message || '保存失败');
    } finally {
      setSaving(null);
    }
  };

  const handleReset = async (featureKey: string) => {
    if (!window.confirm('确认删除该定价记录？删除后将回退到代码默认价格。')) return;
    setSaving(featureKey);
    try {
      await deleteFeaturePricing(featureKey);
      await fetchData();
    } catch (e: any) {
      setError(e.message || '删除失败');
    } finally {
      setSaving(null);
    }
  };

  if (loading) {
    return <div className="text-sm text-slate-500">加载中...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">功能积分定价</h1>
        <p className="mt-2 text-sm text-slate-500">
          配置每个 AI 功能的积分成本。修改后用户端会立即看到新价格。
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>
      )}

      <div className="card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">功能</th>
              <th className="px-4 py-3">key</th>
              <th className="px-4 py-3">描述</th>
              <th className="px-4 py-3 w-32">积分</th>
              <th className="px-4 py-3 w-24">状态</th>
              <th className="px-4 py-3 w-32">最后修改</th>
              <th className="px-4 py-3 w-40 text-right">操作</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const edit = edits[item.featureKey] || { pointsCost: item.pointsCost, isEnabled: item.isEnabled };
              const dirty =
                edit.pointsCost !== item.pointsCost || edit.isEnabled !== item.isEnabled;
              const savingNow = saving === item.featureKey;
              return (
                <tr key={item.featureKey} className="border-t border-slate-100">
                  <td className="px-4 py-3 font-medium text-slate-900">{item.displayName}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{item.featureKey}</td>
                  <td className="px-4 py-3 text-xs text-slate-600 max-w-xs">
                    <div className="line-clamp-2">{item.description}</div>
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      min={0}
                      max={10000}
                      value={edit.pointsCost}
                      onChange={(e) =>
                        setEdits({
                          ...edits,
                          [item.featureKey]: { ...edit, pointsCost: Number(e.target.value) || 0 },
                        })
                      }
                      className="w-20 rounded border border-slate-200 px-2 py-1 text-sm outline-none focus:border-blue-500"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <label className="inline-flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={edit.isEnabled}
                        onChange={(e) =>
                          setEdits({
                            ...edits,
                            [item.featureKey]: { ...edit, isEnabled: e.target.checked },
                          })
                        }
                        className="h-4 w-4 rounded border-slate-300 text-blue-600"
                      />
                      <span className={edit.isEnabled ? 'text-green-700' : 'text-slate-400'}>
                        {edit.isEnabled ? '启用' : '禁用'}
                      </span>
                    </label>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {item.updatedBy && <div>by {item.updatedBy}</div>}
                    {item.updatedAt && (
                      <div>{new Date(item.updatedAt).toLocaleString('zh-CN')}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleSave(item.featureKey)}
                      disabled={!dirty || savingNow}
                      className="btn btn-primary btn-sm mr-1 disabled:opacity-40"
                    >
                      <Save size={14} />
                      {savingNow ? '保存中' : '保存'}
                    </button>
                    <button
                      onClick={() => handleReset(item.featureKey)}
                      disabled={savingNow}
                      className="btn btn-sm text-red-600 hover:bg-red-50"
                      title="恢复默认"
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="rounded-lg bg-blue-50 px-4 py-3 text-xs text-blue-700">
        <strong>提示：</strong>
        删除记录会回退到代码内置的默认积分。如需新增功能，请在后端代码 DEFAULT_PRICING 中添加。
      </div>
    </div>
  );
}
