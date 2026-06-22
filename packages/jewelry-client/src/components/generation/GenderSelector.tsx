import { useState, useEffect } from 'react';
import { getOptions, unwrapApiData, type OptionItem } from '../../api/client';

const DEFAULT_GENDERS = [
  { key: 'men', label: '男装', activeClass: 'bg-blue-600 text-white' },
  { key: 'women', label: '女装', activeClass: 'bg-pink-600 text-white' },
  { key: 'boys', label: '男童', activeClass: 'bg-green-600 text-white' },
  { key: 'girls', label: '女童', activeClass: 'bg-purple-600 text-white' },
  { key: 'unisex', label: '中性款', activeClass: 'bg-brand-600 text-white' },
];

const COLOR_MAP: Record<string, string> = {
  men: 'bg-blue-600 text-white',
  women: 'bg-pink-600 text-white',
  boys: 'bg-green-600 text-white',
  girls: 'bg-purple-600 text-white',
  unisex: 'bg-brand-600 text-white',
};

interface GenderSelectorProps {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
}

export default function GenderSelector({ value, onChange, required }: GenderSelectorProps) {
  const [options, setOptions] = useState<{ key: string; label: string; activeClass: string }[]>(DEFAULT_GENDERS);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const res = await getOptions('gender');
        const data = unwrapApiData<OptionItem[]>(res) ?? [];
        if (!mounted) return;
        if (data.length > 0) {
          setOptions(
            data
              .filter((g) => g.isEnabled !== false)
              .map((g) => ({
                key: g.key,
                label: g.label,
                activeClass: COLOR_MAP[g.key] || 'bg-brand-600 text-white',
              }))
          );
        }
      } catch (err) {
        console.warn('[GenderSelector] 远端选项拉取失败，使用本地兜底:', (err as Error)?.message);
      }
    };
    load();
    return () => { mounted = false; };
  }, []);

  return (
    <div className="card p-5">
      <h3 className="font-semibold text-gray-900 mb-2">
        适用人群{required && <span className="text-red-500 ml-1">*</span>}
      </h3>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => (
          <button
            key={opt.key}
            type="button"
            onClick={() => onChange(value === opt.key ? '' : opt.key)}
            className={`px-4 py-2 rounded-lg text-sm transition-colors ${
              value === opt.key
                ? opt.activeClass
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
