import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useActiveStyle } from './ActiveStyleContext';

// ─── Types ────────────────────────────────────────────────

export interface GenerationRecord {
  id: string;
  feature: string;
  category: string;
  material: string;
  changeMaterialSelection?: string[];
  silhouette: string;
  requirements: string;
  selectedElements: string[];
  analysisColor: string;
  analysisStyle: string;
  referenceImageId: string;
  referenceImagePath: string;
  resultImagePath: string;
  createdAt: string;
  colorFamily?: string;
  targetColors?: string[];
  targetColorSummary?: string;
  genderGroup?: string;
}

interface GenerationHistoryContextValue {
  /** 当前会话的生成记录列表（最新的在前） */
  history: GenerationRecord[];
  /** 是否显示历史面板 */
  showHistory: boolean;
  /** 切换历史面板显示 */
  toggleHistory: () => void;
  /** 设置历史面板显示状态 */
  setShowHistory: (show: boolean) => void;
  /** 添加一条生成记录 */
  addRecord: (record: GenerationRecord) => void;
  /** 清空所有生成记录 */
  clearHistory: () => void;
  /** 清空指定 feature 的生成记录（切换参考图时只清当前 feature，不影响其他模块） */
  clearHistoryByFeature: (feature: string) => void;
  /** 当前展开参数的记录 ID */
  expandedRecord: string | null;
  /** 设置展开参数的记录 ID */
  setExpandedRecord: (id: string | null) => void;
}

// ─── Context ──────────────────────────────────────────────

const STORAGE_KEY_PREFIX = 'jewelry_generation_history_';
const MAX_HISTORY_RECORDS = 24;

const GenerationHistoryContext = createContext<GenerationHistoryContextValue>({
  history: [],
  showHistory: false,
  toggleHistory: () => {},
  setShowHistory: () => {},
  addRecord: () => {},
  clearHistory: () => {},
  clearHistoryByFeature: () => {},
  expandedRecord: null,
  setExpandedRecord: () => {},
});

// ─── Provider ─────────────────────────────────────────────

export function GenerationHistoryProvider({ children }: { children: ReactNode }) {
  const { activeStyleId } = useActiveStyle();
  const [history, setHistory] = useState<GenerationRecord[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [expandedRecord, setExpandedRecord] = useState<string | null>(null);

  // 记住上一次的 activeStyleId，用于检测项目切换
  const prevStyleIdRef = useRef<string | null>(null);

  // sessionStorage key 跟随项目：每个项目独立保存历史
  const storageKey = activeStyleId ? `${STORAGE_KEY_PREFIX}${activeStyleId}` : STORAGE_KEY_PREFIX + '_none';

  // 项目切换时清空历史 + 从新项目的 sessionStorage 恢复
  useEffect(() => {
    if (prevStyleIdRef.current === activeStyleId) return;
    prevStyleIdRef.current = activeStyleId;

    // 切项目 → 清空当前历史
    setHistory([]);
    setExpandedRecord(null);

    // 从新项目的 sessionStorage 恢复
    if (activeStyleId) {
      try {
        const saved = sessionStorage.getItem(storageKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setHistory(parsed.slice(0, MAX_HISTORY_RECORDS));
          }
        }
      } catch {
        // ignore
      }
    }
  }, [activeStyleId, storageKey]);

  // 持久化：每次 history 变化时写入当前项目的 sessionStorage
  useEffect(() => {
    try {
      if (history.length > 0) {
        sessionStorage.setItem(storageKey, JSON.stringify(history));
      } else {
        sessionStorage.removeItem(storageKey);
      }
    } catch {
      // ignore
    }
  }, [history, storageKey]);

  const addRecord = useCallback((record: GenerationRecord) => {
    setHistory((prev) => [record, ...prev.filter((item) => item.id !== record.id)].slice(0, MAX_HISTORY_RECORDS));
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    setExpandedRecord(null);
  }, []);

  const clearHistoryByFeature = useCallback((featureKey: string) => {
    setHistory((prev) => prev.filter((r) => r.feature !== featureKey));
    setExpandedRecord(null);
  }, []);

  const toggleHistory = useCallback(() => {
    setShowHistory((prev) => !prev);
  }, []);

  const value = useMemo(
    () => ({
      history,
      showHistory,
      toggleHistory,
      setShowHistory,
      addRecord,
      clearHistory,
      clearHistoryByFeature,
      expandedRecord,
      setExpandedRecord,
    }),
    [history, showHistory, toggleHistory, addRecord, clearHistory, clearHistoryByFeature, expandedRecord],
  );

  return (
    <GenerationHistoryContext.Provider value={value}>
      {children}
    </GenerationHistoryContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────

export function useGenerationHistory() {
  return useContext(GenerationHistoryContext);
}
