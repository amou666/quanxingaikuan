import { useState, useMemo } from 'react';
import { Search, X } from 'lucide-react';
import type { PantoneColor } from '@fashionai/shared';

export interface PantoneSwatchPickerProps {
  value: string[];
  onChange: (colors: string[]) => void;
  max?: number;
  palette: Record<string, PantoneColor[]>;
}

const MAX_DISPLAY_PER_FAMILY = 12;

export function PantoneSwatchPicker({ value, onChange, max = 4, palette }: PantoneSwatchPickerProps) {
  const [search, setSearch] = useState('');
  const [expandedFamily, setExpandedFamily] = useState<string | null>(null);

  const families = useMemo(() => Object.keys(palette).filter((k) => palette[k]?.length > 0), [palette]);

  const filteredFamilies = useMemo(() => {
    if (!search.trim()) return families;
    const q = search.toLowerCase();
    return families.filter((name) => {
      const hasMatch = palette[name]?.some(
        (c) => c.code.toLowerCase().includes(q) || c.hex.toLowerCase() === q,
      );
      return hasMatch;
    });
  }, [families, palette, search]);

  const toggleColor = (code: string) => {
    if (value.includes(code)) {
      onChange(value.filter((c) => c !== code));
    } else if (value.length < max) {
      onChange([...value, code]);
    }
  };

  return (
    <div className="space-y-3">
      {/* Selected colors preview */}
      {value.length > 0 && (
        <div className="flex flex-wrap gap-2 p-2 rounded-lg bg-slate-50 border border-slate-100">
          {value.map((code) => {
            const found = Object.values(palette)
              .flat()
              .find((c) => c.code === code);
            return (
              <span
                key={code}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs"
              >
                <span
                  className="inline-block w-3.5 h-3.5 rounded-full border border-slate-300"
                  style={{ backgroundColor: found?.hex || '#ccc' }}
                />
                {code}
                <button
                  type="button"
                  onClick={() => toggleColor(code)}
                  className="text-slate-400 hover:text-red-500"
                >
                  <X size={12} />
                </button>
              </span>
            );
          })}
        </div>
      )}

      {/* Search */}
      <div className="relative">
        <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜索色号..."
          className="w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 py-2 text-xs focus:border-blue-500 focus:outline-none"
        />
      </div>

      {/* Family accordion */}
      <div className="max-h-64 overflow-y-auto space-y-1">
        {filteredFamilies.map((family) => {
          const colors = palette[family] || [];
          const isExpanded = expandedFamily === family;
          const displayColors = isExpanded ? colors : colors.slice(0, MAX_DISPLAY_PER_FAMILY);
          const hasMore = colors.length > MAX_DISPLAY_PER_FAMILY;

          return (
            <div key={family} className="border border-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setExpandedFamily(isExpanded ? null : family)}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 rounded-t-lg"
              >
                <span>
                  {family} ({colors.length})
                </span>
                <span className="text-slate-400 text-[10px]">{isExpanded ? '收起' : '展开'}</span>
              </button>
              <div className={`px-3 pb-2 ${isExpanded ? '' : 'max-h-0 overflow-hidden'}`}>
                {isExpanded && (
                  <div className="flex flex-wrap gap-1.5">
                    {displayColors.map((c) => {
                      const selected = value.includes(c.code);
                      const atLimit = value.length >= max && !selected;
                      return (
                        <button
                          key={c.code}
                          type="button"
                          disabled={atLimit}
                          onClick={() => toggleColor(c.code)}
                          title={`${c.code} ${c.hex}`}
                          className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] border transition ${
                            selected
                              ? 'border-blue-500 bg-blue-50 text-blue-700'
                              : atLimit
                                ? 'border-slate-100 bg-slate-50 text-slate-300 cursor-not-allowed'
                                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                          }`}
                        >
                          <span
                            className="inline-block w-3 h-3 rounded-full border border-slate-200"
                            style={{ backgroundColor: c.hex }}
                          />
                          {c.code}
                        </button>
                      );
                    })}
                  </div>
                )}
                {hasMore && !isExpanded && (
                  <p className="text-[10px] text-slate-400 mt-1">
                    还有 {colors.length - MAX_DISPLAY_PER_FAMILY} 个色号...
                  </p>
                )}
              </div>
            </div>
          );
        })}

        {filteredFamilies.length === 0 && (
          <p className="text-center text-xs text-slate-400 py-8">未找到匹配的色号</p>
        )}
      </div>

      <p className="text-[10px] text-slate-400">
        已选 {value.length}/{max} 个颜色
      </p>
    </div>
  );
}
