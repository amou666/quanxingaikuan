import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'warn' | 'info';

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
  /** 自动消失时间(ms)，0 表示常驻 */
  duration: number;
}

interface ToastContextValue {
  show: (message: string, opts?: { variant?: ToastVariant; duration?: number }) => void;
  success: (message: string, duration?: number) => void;
  error: (message: string, duration?: number) => void;
  warn: (message: string, duration?: number) => void;
  info: (message: string, duration?: number) => void;
  dismiss: (id: number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

type Action =
  | { type: 'add'; item: ToastItem }
  | { type: 'remove'; id: number };

function reducer(state: ToastItem[], action: Action): ToastItem[] {
  switch (action.type) {
    case 'add':
      return [...state, action.item];
    case 'remove':
      return state.filter((t) => t.id !== action.id);
    default:
      return state;
  }
}

const VARIANT_STYLES: Record<ToastVariant, { bg: string; border: string; icon: any; iconColor: string }> = {
  success: {
    bg: 'bg-emerald-50/95',
    border: 'border-emerald-200',
    icon: CheckCircle2,
    iconColor: 'text-emerald-600',
  },
  error: {
    bg: 'bg-rose-50/95',
    border: 'border-rose-200',
    icon: AlertCircle,
    iconColor: 'text-rose-600',
  },
  warn: {
    bg: 'bg-amber-50/95',
    border: 'border-amber-200',
    icon: AlertTriangle,
    iconColor: 'text-amber-600',
  },
  info: {
    bg: 'bg-sky-50/95',
    border: 'border-sky-200',
    icon: Info,
    iconColor: 'text-sky-600',
  },
};

const DEFAULT_DURATION: Record<ToastVariant, number> = {
  success: 3000,
  error: 5000,
  warn: 4000,
  info: 3000,
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, dispatch] = useReducer(reducer, []);
  const counterRef = useRef(0);
  const timersRef = useRef<Map<number, number>>(new Map());

  const dismiss = useCallback((id: number) => {
    const t = timersRef.current.get(id);
    if (t) {
      window.clearTimeout(t);
      timersRef.current.delete(id);
    }
    dispatch({ type: 'remove', id });
  }, []);

  const show = useCallback<ToastContextValue['show']>(
    (message, opts) => {
      const variant = opts?.variant ?? 'info';
      const duration = opts?.duration ?? DEFAULT_DURATION[variant];
      const id = ++counterRef.current;
      const item: ToastItem = { id, message, variant, duration };
      dispatch({ type: 'add', item });
      if (duration > 0) {
        const handle = window.setTimeout(() => dismiss(id), duration);
        timersRef.current.set(id, handle);
      }
    },
    [dismiss],
  );

  const success = useCallback((m: string, d?: number) => show(m, { variant: 'success', duration: d }), [show]);
  const error = useCallback((m: string, d?: number) => show(m, { variant: 'error', duration: d }), [show]);
  const warn = useCallback((m: string, d?: number) => show(m, { variant: 'warn', duration: d }), [show]);
  const info = useCallback((m: string, d?: number) => show(m, { variant: 'info', duration: d }), [show]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((handle) => window.clearTimeout(handle));
      timers.clear();
    };
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({ show, success, error, warn, info, dismiss }),
    [show, success, error, warn, info, dismiss],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {typeof document !== 'undefined' &&
        createPortal(
          <div className="pointer-events-none fixed inset-x-0 top-4 z-[30000] flex flex-col items-center gap-2 px-4">
            {toasts.map((t) => {
              const style = VARIANT_STYLES[t.variant];
              const Icon = style.icon;
              return (
                <div
                  key={t.id}
                  role="status"
                  className={`pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-xl border ${style.border} ${style.bg} px-4 py-3 shadow-lg backdrop-blur-md animate-modal-in`}
                >
                  <Icon size={20} className={`mt-0.5 shrink-0 ${style.iconColor}`} />
                  <p className="flex-1 text-sm leading-5 text-slate-800">{t.message}</p>
                  <button
                    type="button"
                    onClick={() => dismiss(t.id)}
                    className="shrink-0 rounded-md p-1 text-slate-400 transition-colors hover:bg-white/60 hover:text-slate-700"
                    aria-label="关闭"
                  >
                    <X size={14} />
                  </button>
                </div>
              );
            })}
          </div>,
          document.body,
        )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast 必须在 <ToastProvider> 内使用');
  }
  return ctx;
}
