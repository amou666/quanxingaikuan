import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { setWorkbenchState as setWorkbenchStateApi } from '../api/client';

export type WorkbenchFlowState =
  | 'idle' // 还未选款
  | 'selected' // 已选款，待提取
  | 'extracted'; // 已提取单款，待加入选款或继续改款

export interface WorkbenchFlowSnapshot {
  state: WorkbenchFlowState;
  selectedQuad: number;
  extractedImageId: string | null;
}

export interface UseWorkbenchFlowOptions {
  projectId: string | null;
  /** 初始状态：刷新页面或切项目时由调用方传入。 */
  initialSnapshot?: Partial<WorkbenchFlowSnapshot> | null;
  /** 远端写入防抖 */
  debounceMs?: number;
}

const STEPS: WorkbenchFlowState[] = [
  'idle',
  'selected',
  'extracted',
];

const DEFAULT_SNAPSHOT: WorkbenchFlowSnapshot = {
  state: 'idle',
  selectedQuad: 0,
  extractedImageId: null,
};

function clampState(input: string | undefined): WorkbenchFlowState {
  if (STEPS.includes(input as WorkbenchFlowState)) {
    return input as WorkbenchFlowState;
  }
  return 'idle';
}

/**
 * 编辑工作台步骤状态机。
 *
 * 设计原则：
 * 1. 状态只能往前推进（也可以回到 idle 表示"换款式重来"）
 * 2. 切换款式时清空已提取图片，避免把上一款加入选款
 * 3. 远端持久化由本 hook 全权负责：本地状态变更 → 防抖 → PATCH /style-projects/:id/workbench-state
 * 4. 按钮 disabled / 步骤提示等"可不可以"派生属性集中暴露，调用方不再散落判断
 */
export function useWorkbenchFlow(options: UseWorkbenchFlowOptions) {
  const { projectId, initialSnapshot, debounceMs = 600 } = options;
  const [snapshot, setSnapshot] = useState<WorkbenchFlowSnapshot>(() => {
    if (!initialSnapshot) return { ...DEFAULT_SNAPSHOT };
    return {
      ...DEFAULT_SNAPSHOT,
      ...initialSnapshot,
      state: clampState(initialSnapshot.state),
    };
  });

  // 远端写入去重
  const lastWrittenRef = useRef<string>('');
  const writeTimerRef = useRef<number | null>(null);
  const latestRef = useRef(snapshot);
  latestRef.current = snapshot;

  const flush = useCallback(
    (next: WorkbenchFlowSnapshot) => {
      if (!projectId) return;
      const serialized = JSON.stringify(next);
      if (serialized === lastWrittenRef.current) return;
      setWorkbenchStateApi(projectId, next as unknown as Record<string, any>)
        .then(() => {
          lastWrittenRef.current = serialized;
        })
        .catch(() => {
          // 静默失败：远端只用于"跨设备恢复"，落库失败不影响当前会话
        });
    },
    [projectId],
  );

  // 内部 setter：变更后写本地 + 防抖落库
  const update = useCallback(
    (patch: Partial<WorkbenchFlowSnapshot>) => {
      setSnapshot((prev) => {
        const next: WorkbenchFlowSnapshot = { ...prev, ...patch };
        if (writeTimerRef.current) {
          window.clearTimeout(writeTimerRef.current);
        }
        writeTimerRef.current = window.setTimeout(() => {
          writeTimerRef.current = null;
          flush(next);
        }, debounceMs);
        return next;
      });
    },
    [debounceMs, flush],
  );

  // === 状态推进动作 ===
  const selectQuad = useCallback(
    (quadIndex: number) => {
      // 选款式：重置下游状态，避免脏数据
      update({
        state: 'selected',
        selectedQuad: quadIndex,
        extractedImageId: null,
      });
    },
    [update],
  );

  const markExtracted = useCallback(
    (extractedImageId: string) => {
      update({ state: 'extracted', extractedImageId });
    },
    [update],
  );

  // === 重置 / 切换款式 ===
  const reset = useCallback(() => {
    const next: WorkbenchFlowSnapshot = { ...DEFAULT_SNAPSHOT };
    setSnapshot(next);
    if (writeTimerRef.current) {
      window.clearTimeout(writeTimerRef.current);
      writeTimerRef.current = null;
    }
    if (projectId) {
      // 静默落库：失败时只留痕（不影响 reset 流程），因为 reset 本身就是把状态清空
      setWorkbenchStateApi(projectId, null).catch((err) => {
        const status = err?.statusCode ?? err?.status;
        if (status && status !== 401) {
          console.warn('[useWorkbenchFlow] reset 远端清空失败:', err?.message);
        }
      });
      lastWrittenRef.current = JSON.stringify(next);
    }
  }, [projectId]);

  // === 派生能力（替换散落在 JSX 里的 disabled 判断） ===
  const can = useMemo(
    () => ({
      selectQuad: snapshot.state === 'idle' || snapshot.state === 'selected',
      extract: snapshot.state === 'selected',
      reset: true,
    }),
    [snapshot.state],
  );

  const stepIndex = useMemo(() => STEPS.indexOf(snapshot.state), [snapshot.state]);

  // 卸载前 flush 一次未落库的状态
  useEffect(() => {
    return () => {
      if (writeTimerRef.current && projectId) {
        window.clearTimeout(writeTimerRef.current);
        writeTimerRef.current = null;
        flush(latestRef.current);
      }
    };
  }, [flush, projectId]);

  return {
    snapshot,
    stepIndex,
    totalSteps: STEPS.length,
    can,
    selectQuad,
    markExtracted,
    reset,
  };
}

export type UseWorkbenchFlow = ReturnType<typeof useWorkbenchFlow>;
