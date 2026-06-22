
import { useState } from 'react';
import { PantoneSwatchPicker } from './PantoneSwatchPicker';
import { PANTONE_CATALOG } from '@fashionai/shared';

interface RecolorPanelProps {
  initialTargetColors?: string[];
  initialRequirements?: string;
  onChange: (data: { targetColors: string[]; requirements: string }) => void;
}

/**
 * Q3 重构：从原 GenerationPage 拆出"换色"面板。
 */
export function RecolorPanel({ initialTargetColors, initialRequirements, onChange }: RecolorPanelProps) {
  const [targetColors, setTargetColors] = useState<string[]>(initialTargetColors || []);
  const [requirements, setRequirements] = useState(initialRequirements || '');

  const handleColorsChange = (colors: string[]) => {
    setTargetColors(colors);
    onChange({ targetColors: colors, requirements });
  };

  const handleRequirementsChange = (v: string) => {
    setRequirements(v);
    onChange({ targetColors, requirements: v });
  };

  return (
    <div className="space-y-4">
      <div>
        <h4 className="text-sm font-semibold text-slate-800">选定 Pantone 色（最多 4 个）</h4>
        <p className="mt-1 text-xs text-slate-500">从色库中选择目标颜色。AI 会保留原版型与材质感，仅替换颜色。</p>
      </div>
      <PantoneSwatchPicker value={targetColors} onChange={handleColorsChange} max={4} palette={PANTONE_CATALOG} />
      <div>
        <label className="text-sm font-semibold text-slate-800">补充要求（可选）</label>
        <textarea
          value={requirements}
          onChange={(e) => handleRequirementsChange(e.target.value)}
          placeholder="例如：颜色饱和度提高 20%；保持原有光泽感"
          className="mt-2 w-full rounded-lg border border-slate-200 bg-white p-3 text-sm shadow-sm focus:border-blue-500 focus:outline-none"
          rows={3}
        />
      </div>
    </div>
  );
}

interface ChangeMaterialPanelProps {
  initialMaterials?: string[];
  initialRequirements?: string;
  onChange: (data: { targetMaterials: string[]; requirements: string }) => void;
}

export function ChangeMaterialPanel({ initialMaterials, initialRequirements, onChange }: ChangeMaterialPanelProps) {
  const [materials, setMaterials] = useState<string[]>(initialMaterials || []);
  const [requirements, setRequirements] = useState(initialRequirements || '');
  const [query, setQuery] = useState('');

  const handleChange = (next: string[]) => {
    setMaterials(next);
    onChange({ targetMaterials: next, requirements });
  };

  return (
    <div className="space-y-4">
      <div>
        <h4 className="text-sm font-semibold text-slate-800">目标材质（最多 3 种）</h4>
        <p className="mt-1 text-xs text-slate-500">输入要替换的目标面料，例如棉、真丝、牛仔。</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {materials.map((m) => (
          <span
            key={m}
            className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700 ring-1 ring-blue-200"
          >
            {m}
            <button
              type="button"
              onClick={() => handleChange(materials.filter((x) => x !== m))}
              className="text-blue-500 hover:text-blue-700"
            >
              ×
            </button>
          </span>
        ))}
      </div>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && query.trim() && materials.length < 3) {
            e.preventDefault();
            handleChange([...materials, query.trim()]);
            setQuery('');
          }
        }}
        placeholder="输入面料名后回车，例如 棉、真丝、牛仔"
        className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm shadow-sm focus:border-blue-500 focus:outline-none"
      />
      <textarea
        value={requirements}
        onChange={(e) => {
          setRequirements(e.target.value);
          onChange({ targetMaterials: materials, requirements: e.target.value });
        }}
        placeholder="例如：保留原版型垂感；适合春夏"
        className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm shadow-sm focus:border-blue-500 focus:outline-none"
        rows={3}
      />
    </div>
  );
}

interface ReshapePanelProps {
  initialSilhouettes?: string[];
  initialRequirements?: string;
  onChange: (data: { targetSilhouettes: string[]; requirements: string }) => void;
}

export function ReshapePanel({ initialSilhouettes, initialRequirements, onChange }: ReshapePanelProps) {
  const [silhouettes, setSilhouettes] = useState<string[]>(initialSilhouettes || []);
  const [requirements, setRequirements] = useState(initialRequirements || '');

  return (
    <div className="space-y-4">
      <div>
        <h4 className="text-sm font-semibold text-slate-800">目标版型</h4>
        <p className="mt-1 text-xs text-slate-500">选 1-2 个目标版型，例如宽松加收腰。</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {['loose', 'slim', 'cropped', 'fitted_waist', 'oversized', 'a_line', 'bodycon', 'wide_leg'].map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              const next = silhouettes.includes(k) ? silhouettes.filter((x) => x !== k) : [...silhouettes, k].slice(0, 2);
              setSilhouettes(next);
              onChange({ targetSilhouettes: next, requirements });
            }}
            className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition ${
              silhouettes.includes(k)
                ? 'border-blue-500 bg-blue-50 text-blue-700'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
            }`}
          >
            {k}
          </button>
        ))}
      </div>
      <textarea
        value={requirements}
        onChange={(e) => {
          setRequirements(e.target.value);
          onChange({ targetSilhouettes: silhouettes, requirements: e.target.value });
        }}
        placeholder="例如：保留原领型不变；下摆前短后长"
        className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm shadow-sm focus:border-blue-500 focus:outline-none"
        rows={3}
      />
    </div>
  );
}

interface AddElementPanelProps {
  initialElements?: string[];
  initialRequirements?: string;
  onChange: (data: { targetElements: string[]; requirements: string }) => void;
}

export function AddElementPanel({ initialElements, initialRequirements, onChange }: AddElementPanelProps) {
  const [elements, setElements] = useState<string[]>(initialElements || []);
  const [requirements, setRequirements] = useState(initialRequirements || '');

  const PRESETS = [
    { key: 'bow', label: '蝴蝶结' },
    { key: 'lace', label: '蕾丝' },
    { key: 'pocket', label: '口袋' },
    { key: 'zipper', label: '拉链' },
    { key: 'contrast_trim', label: '撞色边' },
    { key: 'pleat', label: '褶皱' },
    { key: 'embroidery', label: '刺绣' },
    { key: 'ruffle', label: '荷叶边' },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h4 className="text-sm font-semibold text-slate-800">要加入的设计点（最多 3 个）</h4>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => {
              const next = elements.includes(p.key) ? elements.filter((x) => x !== p.key) : [...elements, p.key].slice(0, 3);
              setElements(next);
              onChange({ targetElements: next, requirements });
            }}
            className={`rounded-lg border px-3 py-2 text-xs font-medium transition ${
              elements.includes(p.key)
                ? 'border-blue-500 bg-blue-50 text-blue-700'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>
      <textarea
        value={requirements}
        onChange={(e) => {
          setRequirements(e.target.value);
          onChange({ targetElements: elements, requirements: e.target.value });
        }}
        placeholder="例如：蕾丝只点缀在袖口；撞色边用红色"
        className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm shadow-sm focus:border-blue-500 focus:outline-none"
        rows={3}
      />
    </div>
  );
}
