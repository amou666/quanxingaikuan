import { useEffect, useMemo, useState } from 'react';
import { createOption, deleteOption, getOptions, seedOptions, updateOption } from '../api/client';
import {
  ChevronDown,
  ChevronUp,
  Database,
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from 'lucide-react';

type OptionConfig = {
  id: number;
  type: string;
  key: string;
  label: string;
  category?: string | null;
  sortOrder: number;
  isEnabled: boolean;
};

type OptionTypeConfig = {
  key: string;
  label: string;
  group: '基础选项' | '打样包' | '加卖点' | '一键爆款' | '一键上身';
  helper?: string;
  categoryLabel?: string;
  categoryPlaceholder?: string;
};

type Draft = {
  key: string;
  label: string;
  category: string;
};

const OPTION_TYPES: OptionTypeConfig[] = [
  { key: 'gender', label: '适用人群', group: '基础选项' },
  { key: 'category', label: '品类', group: '基础选项' },
  { key: 'material_category', label: '材质分类', group: '基础选项' },
  {
    key: 'material',
    label: '材质',
    group: '基础选项',
    categoryLabel: '所属分类 Key',
    categoryPlaceholder: '例如 natural、sheer、pile',
  },
  {
    key: 'sample_size_preset',
    label: '样衣尺码预设',
    group: '打样包',
    helper: '打样包基础信息里的样衣尺码快捷按钮。',
  },
  {
    key: 'sample_size_range_preset',
    label: '目标尺码段预设',
    group: '打样包',
    helper: '打样包基础信息里的目标尺码段/身高段快捷按钮。',
  },
  {
    key: 'try_on_gender',
    label: '模特性别',
    group: '一键上身',
    helper: '生成模特和一键上身里的性别/人群选项。',
    categoryLabel: '提示词',
  },
  {
    key: 'try_on_country',
    label: '国家/地区',
    group: '一键上身',
    helper: '生成模特的人种/地区风格选项。',
    categoryLabel: '提示词',
  },
  {
    key: 'try_on_age',
    label: '年龄段',
    group: '一键上身',
    helper: '生成模特的年龄段选项。',
    categoryLabel: '提示词',
  },
  {
    key: 'try_on_height',
    label: '身高体量',
    group: '一键上身',
    helper: '生成模特的身高和比例选项。',
    categoryLabel: '提示词',
  },
  {
    key: 'try_on_hairstyle',
    label: '发型',
    group: '一键上身',
    helper: '生成模特的发型选项。',
    categoryLabel: '提示词',
  },
  {
    key: 'try_on_skin_tone',
    label: '肤色',
    group: '一键上身',
    helper: '生成模特的肤色和皮肤质感选项。',
    categoryLabel: '提示词',
  },
  {
    key: 'try_on_body_type',
    label: '身材',
    group: '一键上身',
    helper: '生成模特的身材比例选项。',
    categoryLabel: '提示词',
  },
  {
    key: 'try_on_face_shape',
    label: '脸型',
    group: '一键上身',
    helper: '生成模特的脸型和五官气质选项。',
    categoryLabel: '提示词',
  },
  {
    key: 'try_on_model_style',
    label: '模特风格',
    group: '一键上身',
    helper: '生成模特的整体气质和穿搭风格。',
    categoryLabel: '提示词',
  },
  {
    key: 'try_on_scene',
    label: '上身场景',
    group: '一键上身',
    helper: '一键上身的拍摄场景选项。',
    categoryLabel: '提示词',
  },
  {
    key: 'add_element_selling_direction',
    label: '卖点方向',
    group: '加卖点',
    helper: '加卖点页面“想卖什么感觉”的老板语言选项，控制商业卖点方向。',
    categoryLabel: '提示词',
    categoryPlaceholder: '例如：强调显瘦显高、腰线比例和上身精神，但不要大改原版型。',
  },
  {
    key: 'add_element_position',
    label: '加点位置',
    group: '加卖点',
    helper: '加卖点页面“加在哪里”的位置选项，可覆盖服装、鞋包、帽子等品类。',
    categoryLabel: '提示词',
    categoryPlaceholder: '例如：优先在领口/帽子位置做局部卖点，位置需符合品类结构。',
  },
  {
    key: 'add_element_detail_type',
    label: '细节类型',
    group: '加卖点',
    helper: '加卖点页面“加什么细节”的工艺/设计手段。',
    categoryLabel: '提示词',
    categoryPlaceholder: '例如：使用可生产的刺绣/贴布/小标细节，随面料褶皱自然融合。',
  },
  {
    key: 'add_element_cost_level',
    label: '成本工艺强度',
    group: '加卖点',
    helper: '控制加卖点的打样难度和成本，避免 AI 做得太复杂。',
    categoryLabel: '提示词',
    categoryPlaceholder: '例如：低成本快反，只允许小面积低风险细节，普通工厂好打样。',
  },
  {
    key: 'pattern_fusion_mode',
    label: '图案融合方式',
    group: '加卖点',
    helper: '图案参考融合里的“做成什么效果”，比如满印花、局部刺绣、贴布章标。',
    categoryLabel: '提示词',
    categoryPlaceholder: '例如：让图案沿衣服褶皱、缝线和透视自然融合，不要像贴纸。',
  },
  {
    key: 'pattern_intensity',
    label: '图案明显程度',
    group: '加卖点',
    helper: '图案参考融合里的“要多明显”，控制轻微点缀、明显卖点、爆款夸张等。',
    categoryLabel: '提示词',
    categoryPlaceholder: '例如：保持图案清晰但必须贴合面料褶皱和材质纹理。',
  },
  {
    key: 'series_direction',
    label: '爆款方向',
    group: '一键爆款',
    helper: '控制一键出爆款的主要生成方向。',
    categoryLabel: '提示词',
    categoryPlaceholder: '例如：生成基础走量款、直播吸睛款、高级质感款、差异化卖点款。',
  },
  {
    key: 'series_variation',
    label: '变化幅度',
    group: '一键爆款',
    helper: '控制 4 款之间差异大小。',
    categoryLabel: '提示词',
  },
  {
    key: 'series_channel',
    label: '销售渠道',
    group: '一键爆款',
    helper: '高级爆款维度，开关开启后才参与生成。',
    categoryLabel: '提示词',
  },
  {
    key: 'series_price_band',
    label: '价格带',
    group: '一键爆款',
    helper: '高级爆款维度，开关开启后才参与生成。',
    categoryLabel: '提示词',
  },
  {
    key: 'series_audience',
    label: '目标人群',
    group: '一键爆款',
    helper: '高级爆款维度，开关开启后才参与生成。',
    categoryLabel: '提示词',
  },
  {
    key: 'series_season',
    label: '季节/上新节奏',
    group: '一键爆款',
    helper: '高级爆款维度，开关开启后才参与生成。',
    categoryLabel: '提示词',
  },
  {
    key: 'series_cost_level',
    label: '成本和工艺',
    group: '一键爆款',
    helper: '高级爆款维度，开关开启后才参与生成。',
    categoryLabel: '提示词',
  },
  {
    key: 'series_hook_type',
    label: '主打爆点',
    group: '一键爆款',
    helper: '高级爆款维度，开关开启后才参与生成。',
    categoryLabel: '提示词',
  },
  {
    key: 'series_assortment',
    label: '货盘结构',
    group: '一键爆款',
    helper: '高级爆款维度，开关开启后才参与生成。',
    categoryLabel: '提示词',
  },
];

const getEmptyDraft = (): Draft => ({ key: '', label: '', category: '' });

const unwrap = <T,>(res: any): T => (res?.data ?? res) as T;

export default function OptionsPage() {
  const [activeType, setActiveType] = useState(OPTION_TYPES[0].key);
  const [options, setOptions] = useState<OptionConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [draft, setDraft] = useState<Draft>(getEmptyDraft);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingDraft, setEditingDraft] = useState<Draft>(getEmptyDraft);
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState('');

  const activeConfig = useMemo(
    () => OPTION_TYPES.find((item) => item.key === activeType) || OPTION_TYPES[0],
    [activeType],
  );
  const showCategoryField = Boolean(activeConfig.categoryLabel);
  const groupedTypes = useMemo(
    () => OPTION_TYPES.reduce<Record<string, OptionTypeConfig[]>>((acc, item) => {
      acc[item.group] = [...(acc[item.group] || []), item];
      return acc;
    }, {}),
    [],
  );

  const loadOptions = async (type: string) => {
    setLoading(true);
    setError('');
    try {
      const data = unwrap<OptionConfig[]>(await getOptions(type));
      setOptions(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err?.message || '加载选项失败');
      setOptions([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOptions(activeType);
    setShowAdd(false);
    setDraft(getEmptyDraft());
    setEditingId(null);
    setEditingDraft(getEmptyDraft());
  }, [activeType]);

  const getCategoryValue = (value: string) => {
    if (!showCategoryField) return undefined;
    return value.trim();
  };

  const handleAdd = async () => {
    if (!draft.key.trim() || !draft.label.trim()) return;
    setSaving(true);
    setError('');
    try {
      await createOption({
        type: activeType,
        key: draft.key.trim(),
        label: draft.label.trim(),
        category: getCategoryValue(draft.category),
        sortOrder: options.length,
      });
      setDraft(getEmptyDraft());
      setShowAdd(false);
      await loadOptions(activeType);
    } catch (err: any) {
      setError(err?.message || '保存失败，Key 可能已经存在');
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (opt: OptionConfig) => {
    setEditingId(opt.id);
    setEditingDraft({
      key: opt.key,
      label: opt.label,
      category: opt.category || '',
    });
  };

  const handleSaveEdit = async (id: number) => {
    if (!editingDraft.key.trim() || !editingDraft.label.trim()) return;
    setSaving(true);
    setError('');
    try {
      await updateOption(String(id), {
        key: editingDraft.key.trim(),
        label: editingDraft.label.trim(),
        category: getCategoryValue(editingDraft.category),
      });
      setEditingId(null);
      setEditingDraft(getEmptyDraft());
      await loadOptions(activeType);
    } catch (err: any) {
      setError(err?.message || '更新失败，Key 可能已经存在');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (opt: OptionConfig) => {
    try {
      await updateOption(String(opt.id), { isEnabled: !opt.isEnabled });
      await loadOptions(activeType);
    } catch (err: any) {
      setError(err?.message || '状态更新失败');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('确定删除这个选项吗？')) return;
    try {
      await deleteOption(String(id));
      await loadOptions(activeType);
    } catch (err: any) {
      setError(err?.message || '删除失败');
    }
  };

  const handleMove = async (opt: OptionConfig, direction: 'up' | 'down') => {
    const idx = options.findIndex((item) => item.id === opt.id);
    if (direction === 'up' && idx === 0) return;
    if (direction === 'down' && idx === options.length - 1) return;
    const swap = options[direction === 'up' ? idx - 1 : idx + 1];
    try {
      await Promise.all([
        updateOption(String(opt.id), { sortOrder: swap.sortOrder }),
        updateOption(String(swap.id), { sortOrder: opt.sortOrder }),
      ]);
      await loadOptions(activeType);
    } catch (err: any) {
      setError(err?.message || '排序更新失败');
    }
  };

  const handleSeed = async () => {
    if (!confirm('将补齐系统预设选项。已有选项不会被覆盖，确定继续？')) return;
    setSeeding(true);
    setError('');
    try {
      const data = unwrap<{ message?: string }>(await seedOptions());
      alert(data?.message || '预设选项已补齐');
      await loadOptions(activeType);
    } catch (err: any) {
      setError(err?.message || '初始化失败');
    } finally {
      setSeeding(false);
    }
  };

  const renderDraftFields = (value: Draft, onChange: (next: Draft) => void, compact = false) => (
    <div className={`grid gap-3 ${compact ? 'grid-cols-[1fr_1.3fr_2fr_auto]' : 'grid-cols-1 md:grid-cols-2'}`}>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-gray-600">Key</span>
        <input
          value={value.key}
          onChange={(event) => onChange({ ...value, key: event.target.value })}
          className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
          placeholder="例如 commercial"
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-xs font-medium text-gray-600">显示名称</span>
        <input
          value={value.label}
          onChange={(event) => onChange({ ...value, label: event.target.value })}
          className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
          placeholder="例如 走量组合"
        />
      </label>
      {showCategoryField && (
        <label className={`block ${compact ? '' : 'md:col-span-2'}`}>
          <span className="mb-1 block text-xs font-medium text-gray-600">{activeConfig.categoryLabel}</span>
          <textarea
            value={value.category}
            onChange={(event) => onChange({ ...value, category: event.target.value })}
            className="min-h-[42px] w-full resize-y rounded-lg border border-gray-200 px-3 py-2 text-sm"
            placeholder={activeConfig.categoryPlaceholder || '填写这个选项对应的 AI 提示词'}
          />
        </label>
      )}
    </div>
  );

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">选项管理</h1>
          <p className="mt-1 text-sm text-gray-500">前台筛选项和一键爆款维度都从这里维护，禁用后前台不再展示。</p>
        </div>
        <button onClick={handleSeed} disabled={seeding} className="btn btn-secondary flex items-center gap-1 text-xs">
          {seeding ? <Loader2 size={14} className="animate-spin" /> : <Database size={14} />}
          补齐预设
        </button>
      </div>

      <div className="mb-4 space-y-3">
        {Object.entries(groupedTypes).map(([group, items]) => (
          <div key={group}>
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">{group}</div>
            <div className="flex flex-wrap gap-2">
              {items.map((item) => (
                <button
                  key={item.key}
                  onClick={() => setActiveType(item.key)}
                  className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                    activeType === item.key
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="card overflow-x-auto">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-gray-800">
              {activeConfig.label}列表（{options.length}）
            </h2>
            {activeConfig.helper && <p className="mt-1 text-xs text-gray-500">{activeConfig.helper}</p>}
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => loadOptions(activeType)} className="btn btn-secondary flex items-center gap-1 text-xs">
              <RefreshCw size={14} />
              刷新
            </button>
            <button onClick={() => setShowAdd((value) => !value)} className="btn btn-primary flex items-center gap-1 text-xs">
              <Plus size={14} />
              新增
            </button>
          </div>
        </div>

        {error && <div className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</div>}

        {showAdd && (
          <div className="mb-4 space-y-3 rounded-lg bg-gray-50 p-4">
            {renderDraftFields(draft, setDraft)}
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowAdd(false)} className="btn btn-secondary text-xs">
                取消
              </button>
              <button
                onClick={handleAdd}
                disabled={saving || !draft.key.trim() || !draft.label.trim()}
                className="btn btn-primary flex items-center gap-1 text-xs"
              >
                {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                保存
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="py-10 text-center text-gray-400">
            <Loader2 size={24} className="mx-auto mb-2 animate-spin" />
            加载中...
          </div>
        ) : options.length === 0 ? (
          <div className="py-10 text-center text-gray-400">暂无数据，可以新增或点击补齐预设。</div>
        ) : (
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-b border-gray-200 text-left text-gray-500">
                <th className="w-16 pb-3 font-medium">排序</th>
                <th className="pb-3 font-medium">Key</th>
                <th className="pb-3 font-medium">显示名称</th>
                {showCategoryField && <th className="pb-3 font-medium">{activeConfig.categoryLabel}</th>}
                <th className="w-20 pb-3 font-medium">状态</th>
                <th className="w-40 pb-3 font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {options.map((opt) => {
                const isEditing = editingId === opt.id;
                return (
                  <tr key={opt.id} className="border-b border-gray-100 align-top hover:bg-gray-50">
                    <td className="py-2.5 text-gray-400">{opt.sortOrder}</td>
                    {isEditing ? (
                      <>
                        <td className="py-2.5" colSpan={showCategoryField ? 3 : 2}>
                          {renderDraftFields(editingDraft, setEditingDraft, showCategoryField)}
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="py-2.5 font-mono text-xs text-gray-600">{opt.key || '(空)'}</td>
                        <td className="py-2.5 font-medium text-gray-900">{opt.label}</td>
                        {showCategoryField && (
                          <td className="max-w-[440px] whitespace-pre-wrap py-2.5 text-xs leading-5 text-gray-500">
                            {opt.category || '-'}
                          </td>
                        )}
                      </>
                    )}
                    <td className="py-2.5">
                      <button
                        onClick={() => handleToggle(opt)}
                        className={`badge ${opt.isEnabled ? 'badge-success' : 'badge-danger'} cursor-pointer`}
                      >
                        {opt.isEnabled ? '启用' : '禁用'}
                      </button>
                    </td>
                    <td className="py-2.5">
                      <div className="flex items-center gap-1">
                        {isEditing ? (
                          <>
                            <button
                              onClick={() => handleSaveEdit(opt.id)}
                              disabled={saving || !editingDraft.key.trim() || !editingDraft.label.trim()}
                              className="p-1 text-gray-500 hover:text-blue-600 disabled:opacity-50"
                              title="保存"
                            >
                              <Save size={14} />
                            </button>
                            <button
                              onClick={() => {
                                setEditingId(null);
                                setEditingDraft(getEmptyDraft());
                              }}
                              className="p-1 text-gray-500 hover:text-gray-800"
                              title="取消"
                            >
                              <X size={14} />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => handleMove(opt, 'up')}
                              className="p-1 text-gray-400 hover:text-gray-700"
                              title="上移"
                            >
                              <ChevronUp size={14} />
                            </button>
                            <button
                              onClick={() => handleMove(opt, 'down')}
                              className="p-1 text-gray-400 hover:text-gray-700"
                              title="下移"
                            >
                              <ChevronDown size={14} />
                            </button>
                            <button onClick={() => startEdit(opt)} className="p-1 text-gray-400 hover:text-blue-600" title="编辑">
                              <Edit3 size={14} />
                            </button>
                            <button onClick={() => handleDelete(opt.id)} className="p-1 text-gray-400 hover:text-red-600" title="删除">
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
