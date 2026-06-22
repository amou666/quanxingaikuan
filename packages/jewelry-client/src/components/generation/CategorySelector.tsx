import { useState, useEffect } from 'react';
import { CATEGORY_OPTIONS } from '@fashionai/shared/src/constants';
import { getOptions, unwrapApiData, type OptionItem } from '../../api/client';

interface CategorySelectorProps {
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  allowAutoOption?: boolean;
  title?: string;
}

export default function CategorySelector({
  value,
  onChange,
  required,
  allowAutoOption = false,
  title = '品类',
}: CategorySelectorProps) {
  const [options, setOptions] = useState<{ key: string; label: string }[]>(
    CATEGORY_OPTIONS.map((c) => ({ key: c.key, label: c.label }))
  );

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const res = await getOptions('category');
        const data = unwrapApiData<OptionItem[]>(res) ?? [];
        if (!mounted) return;
        if (data.length > 0) {
          setOptions(data.filter((c) => c.isEnabled !== false).map((c) => ({ key: c.key, label: c.label })));
        }
      } catch (err) {
        console.warn('[CategorySelector] 远端选项拉取失败，使用本地兜底:', (err as Error)?.message);
      }
    };
    load();
    return () => { mounted = false; };
  }, []);

  return (
    <div className="card p-5">
      <h3 className="font-semibold text-gray-900 mb-2">
        {title}{required && <span className="text-red-500 ml-1">*</span>}
      </h3>
      <div className="flex flex-wrap gap-2">
        {allowAutoOption && (
          <button
            type="button"
            onClick={() => onChange('')}
            className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
              !value
                ? 'bg-brand-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            AI判断
          </button>
        )}
        {options.map((cat) => (
          <button
            key={cat.key}
            type="button"
            onClick={() => onChange(value === cat.key ? '' : cat.key)}
            className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
              value === cat.key
                ? 'bg-brand-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>
    </div>
  );
}
