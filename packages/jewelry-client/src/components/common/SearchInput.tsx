import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  /** 防抖毫秒数，0 表示不做防抖。默认 300ms。 */
  debounceMs?: number;
  placeholder?: string;
  className?: string;
}

/**
 * 带防抖的搜索输入框。
 *
 * 设计要点：
 * - 内部维护 local state 立刻响应输入
 * - debounced 把稳定值推给父组件
 * - 父组件只需要把 onChange 接到查询参数上即可
 */
export default function SearchInput({
  value,
  onChange,
  debounceMs = 300,
  placeholder = '搜索...',
  className = '',
}: SearchInputProps) {
  const [local, setLocal] = useState(value);

  // 父组件外部重置时同步
  useEffect(() => {
    setLocal(value);
  }, [value]);

  // 防抖推送给父组件
  useEffect(() => {
    if (debounceMs <= 0) {
      if (local !== value) onChange(local);
      return;
    }
    const timer = window.setTimeout(() => {
      if (local !== value) onChange(local);
    }, debounceMs);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [local, debounceMs]);

  return (
    <div className={`relative ${className}`}>
      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
      <input
        type="text"
        className="input w-full pl-9 pr-9"
        placeholder={placeholder}
        value={local}
        onChange={(e) => setLocal(e.target.value)}
      />
      {local && (
        <button
          type="button"
          onClick={() => {
            setLocal('');
            onChange('');
          }}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
          title="清空"
        >
          <X size={13} />
        </button>
      )}
    </div>
  );
}
