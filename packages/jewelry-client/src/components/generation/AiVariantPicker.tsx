import { Check } from 'lucide-react';

interface AiVariantPickerProps {
  variants: string[];
  selectedVariants: number[];
  onToggleVariant: (index: number) => void;
}

export default function AiVariantPicker({
  variants,
  selectedVariants,
  onToggleVariant,
}: AiVariantPickerProps) {
  if (variants.length === 0) return null;

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-gray-900">AI 推荐款式（已选 {selectedVariants.length}/4）</h3>
        <span className="text-xs text-gray-500">点击卡片选择/取消，最多选4个</span>
      </div>
      <div className="grid grid-cols-2 gap-2 max-h-[400px] overflow-y-auto pr-1">
        {variants.map((variant, index) => {
          const selected = selectedVariants.includes(index);
          return (
            <button
              key={index}
              onClick={() => onToggleVariant(index)}
              className={`p-3 rounded-lg border-2 text-left text-sm transition-all ${
                selected
                  ? 'border-brand-500 bg-brand-50 text-brand-700'
                  : 'border-gray-200 bg-white hover:border-gray-300 text-gray-700'
              }`}
            >
              <div className="flex items-start gap-2">
                <span className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                  selected ? 'border-brand-500 bg-brand-500 text-white' : 'border-gray-300'
                }`}>
                  {selected && <Check size={12} />}
                </span>
                <span className="flex-1">{variant}</span>
              </div>
            </button>
          );
        })}
      </div>
      {selectedVariants.length > 0 && (
        <div className="mt-3 text-sm text-gray-600">
          已选择 {selectedVariants.length} 个款式，将生成一组图片
        </div>
      )}
    </div>
  );
}
