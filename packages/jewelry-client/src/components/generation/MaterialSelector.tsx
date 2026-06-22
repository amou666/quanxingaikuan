import { useState, useEffect } from 'react';
import { MATERIAL_OPTIONS, MATERIAL_CATEGORIES } from '@fashionai/shared/src/constants';
import { getOptions, unwrapApiData, type OptionItem } from '../../api/client';

interface MaterialSelectorProps {
  value: string;
  onChange: (value: string) => void;
  multiValue?: string[];
  onMultiChange?: (values: string[]) => void;
  maxMultiSelect?: number;
  required?: boolean;
}

export default function MaterialSelector({
  value,
  onChange,
  multiValue,
  onMultiChange,
  maxMultiSelect = 4,
  required,
}: MaterialSelectorProps) {
  const isMultiMode = !!onMultiChange && multiValue !== undefined;
  const [categories, setCategories] = useState<{ key: string; label: string }[]>(MATERIAL_CATEGORIES);
  const [materials, setMaterials] = useState<{ key: string; label: string; category: string }[]>(MATERIAL_OPTIONS);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const [catRes, matRes] = await Promise.all([
          getOptions('material_category'),
          getOptions('material'),
        ]);
        const catData = unwrapApiData<OptionItem[]>(catRes) ?? [];
        const matData = unwrapApiData<OptionItem[]>(matRes) ?? [];
        if (!mounted) return;
        if (catData.length > 0) {
          setCategories(catData.filter((c) => c.isEnabled !== false).map((c) => ({ key: c.key, label: c.label })));
        }
        if (matData.length > 0) {
          setMaterials(matData.filter((m) => m.isEnabled !== false).map((m) => ({ key: m.key, label: m.label, category: (m.category as string) || '' })));
        }
      } catch (err) {
        // fallback to local constants
        console.warn('[MaterialSelector] 远端选项拉取失败，使用本地兜底:', (err as Error)?.message);
      }
    };
    load();
    return () => { mounted = false; };
  }, []);

  const handleClick = (label: string) => {
    if (isMultiMode) {
      if (multiValue.includes(label)) {
        onMultiChange(multiValue.filter((m) => m !== label));
      } else if (multiValue.length < maxMultiSelect) {
        onMultiChange([...multiValue, label]);
      }
    } else {
      onChange(value === label ? '' : label);
    }
  };

  const isSelected = (label: string) => isMultiMode ? multiValue.includes(label) : value === label;
  const isDisabled = (label: string) => isMultiMode && !multiValue.includes(label) && multiValue.length >= maxMultiSelect;

  return (
    <div className="card p-5">
      <h3 className="font-semibold text-gray-900 mb-2">
        材质{required ? <span className="text-red-500 ml-1">*</span> : <span className="text-gray-400">（可选）</span>}
        {isMultiMode && (
          <span className="ml-2 text-sm font-normal text-gray-500">（已选 {multiValue.length}/{maxMultiSelect}）</span>
        )}
      </h3>
      <div className="space-y-3">
        {categories.map((cat) => {
          const catMaterials = materials.filter((m) => m.category === cat.key);
          if (catMaterials.length === 0) return null;
          return (
            <div key={cat.key}>
              <div className="text-xs text-gray-500 mb-1.5 font-medium">{cat.label}</div>
              <div className="flex flex-wrap gap-2">
                {catMaterials.map((mat) => (
                  <button
                    key={mat.key}
                    type="button"
                    onClick={() => handleClick(mat.label)}
                    disabled={isDisabled(mat.label)}
                    className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                      isSelected(mat.label)
                        ? 'bg-brand-600 text-white'
                        : isDisabled(mat.label)
                          ? 'bg-gray-50 text-gray-300 cursor-not-allowed'
                          : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {mat.label}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
