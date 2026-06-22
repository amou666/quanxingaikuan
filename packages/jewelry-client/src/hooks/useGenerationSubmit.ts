import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createTask,
  getTask,
  unwrapApiData,
} from '../api/client';
import type { CreateGenerationTaskPayload } from '../api/client';
import { useToast } from '../components/common/ToastProvider';
import { usePolling } from './usePolling';
import { isFailureTaskStatus, isSuccessTaskStatus, normalizeTaskStatus } from '../utils/taskStatus';

export type GenerationSubmitStatus =
  | 'idle'
  | 'submitting' // 调 createTask 中
  | 'polling' // 已拿到 taskId，在轮询
  | 'succeeded' // 任务成功
  | 'failed' // 任务失败
  | 'timeout'; // 提交阶段超时（taskId 可能已落库）

export interface GenerationTaskLike {
  id: string;
  status: string;
  resultImageId?: string | null;
  errorMessage?: string | null;
  pointsCost?: number;
}

export interface UseGenerationSubmitOptions {
  /** 任务进入终态时回调。父组件可在这里把 task 塞进 GenerationHistory。 */
  onSucceeded?: (task: GenerationTaskLike) => void;
  onFailed?: (task: GenerationTaskLike) => void;
  /** 轮询间隔，默认 3s */
  pollIntervalMs?: number;
  /** 失败提示文案前缀，会拼上后端 message */
  failureMessagePrefix?: string;
}

export interface UseGenerationSubmitReturn {
  status: GenerationSubmitStatus;
  task: GenerationTaskLike | null;
  error: string | null;
  isBusy: boolean;
  /** 提交任务。成功后会立刻进入轮询。 */
  submit: (payload: CreateGenerationTaskPayload) => Promise<GenerationTaskLike | null>;
  /** 主动清空当前状态（例如切 feature）。 */
  reset: () => void;
}

/**
 * 把"提交 + 轮询 + 终态回调"三件套抽到一处。
 * 设计目标：
 * 1. submit() 始终快速返回：要么拿到 taskId 切到 polling，要么在提交阶段失败
 * 2. 提交阶段超时（>120s）记为 timeout 状态，并 toast 提示"可能已落库，请去任务中心看"
 * 3. 轮询阶段 isActive 控制停轮
 * 4. 终态（succeeded/failed）只触发一次回调，避免 React StrictMode 双调用
 */
export function useGenerationSubmit(
  options: UseGenerationSubmitOptions = {},
): UseGenerationSubmitReturn {
  const {
    onSucceeded,
    onFailed,
    pollIntervalMs = 3000,
    failureMessagePrefix = '任务失败',
  } = options;
  const toast = useToast();

  const [status, setStatus] = useState<GenerationSubmitStatus>('idle');
  const [task, setTask] = useState<GenerationTaskLike | null>(null);
  const [error, setError] = useState<string | null>(null);
  const firedCallbackRef = useRef<GenerationSubmitStatus | null>(null);
  // 镜像 status 到 ref：解决轮询闭包陈旧 + 重入竞态
  const statusRef = useRef<GenerationSubmitStatus>('idle');
  // 标记最新 poll 请求的 token；过期响应直接丢弃，防止 stale 覆盖
  const pollTokenRef = useRef(0);

  const safeSetStatus = useCallback((next: GenerationSubmitStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const fetchTask = useCallback(
    async (taskId: string): Promise<GenerationTaskLike | null> => {
      try {
        const res = await getTask(taskId);
        const data = unwrapApiData<GenerationTaskLike>(res);
        if (!data) return null;
        const normalized: GenerationTaskLike = {
          id: data.id,
          status: normalizeTaskStatus(data.status),
          resultImageId: data.resultImageId ?? null,
          errorMessage: data.errorMessage ?? null,
          pointsCost: data.pointsCost,
        };
        setTask(normalized);
        return normalized;
      } catch (err: any) {
        // 静默但记录，便于排查轮询链路
        console.warn('[useGenerationSubmit] fetchTask failed:', err?.message);
        return null;
      }
    },
    [],
  );

  const isBusy = status === 'submitting' || status === 'polling';

  // 终态回调只触发一次
  useEffect(() => {
    if (firedCallbackRef.current === status) return;
    if (status === 'succeeded' && task) {
      firedCallbackRef.current = status;
      onSucceeded?.(task);
    } else if (status === 'failed' && task) {
      firedCallbackRef.current = status;
      onFailed?.(task);
      toast.error(`${failureMessagePrefix}：${task.errorMessage || '请稍后重试'}`);
    }
  }, [status, task, onSucceeded, onFailed, failureMessagePrefix, toast]);

  const poll = useCallback(async () => {
    // 读 ref 而非闭包里的 status，避免 stale
    if (statusRef.current !== 'polling') return;
    if (!task) return;
    const myToken = ++pollTokenRef.current;
    const t = await fetchTask(task.id);
    // 期间被新一次 submit / reset 打断 → 丢弃过期响应
    if (myToken !== pollTokenRef.current) return;
    if (statusRef.current !== 'polling') return;
    if (!t) return;
    if (isSuccessTaskStatus(t.status)) {
      safeSetStatus('succeeded');
    } else if (isFailureTaskStatus(t.status)) {
      safeSetStatus('failed');
      setError(t.errorMessage || 'unknown');
    }
  }, [task, fetchTask, safeSetStatus]);

  usePolling(poll, status === 'polling', pollIntervalMs);

  const submit = useCallback(
    async (payload: CreateGenerationTaskPayload) => {
      if (isBusy) {
        toast.warn('当前还有任务在进行中');
        return null;
      }
      // 重置 poll token：让上一次未完成的轮询响应作废
      pollTokenRef.current++;
      firedCallbackRef.current = null;
      setError(null);
      setTask(null);
      safeSetStatus('submitting');
      try {
        const res: any = await createTask(payload);
        const created = unwrapApiData<GenerationTaskLike>(res);
        if (!created?.id) {
          safeSetStatus('failed');
          setError('未返回任务 ID');
          toast.error('提交失败：未返回任务 ID');
          return null;
        }
        setTask(created);
        safeSetStatus('polling');
        return created;
      } catch (err: any) {
        const isTimeout = err?.code === 'ECONNABORTED' || err?.message?.includes('timeout');
        if (isTimeout) {
          safeSetStatus('timeout');
          toast.warn('提交超时，任务可能已创建，请前往任务中心查看');
        } else {
          safeSetStatus('failed');
          setError(err?.message || '提交失败');
          toast.error(`提交失败：${err?.message || '网络错误'}`);
        }
        return null;
      }
    },
    [isBusy, toast, safeSetStatus],
  );

  const reset = useCallback(() => {
    pollTokenRef.current++;
    safeSetStatus('idle');
    setTask(null);
    setError(null);
    firedCallbackRef.current = null;
  }, [safeSetStatus]);

  return { status, task, error, isBusy, submit, reset };
}
