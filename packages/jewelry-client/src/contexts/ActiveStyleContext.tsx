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
import {
  getStyleProject,
  setActiveReferenceImage,
  unwrapApiData,
} from '../api/client';
import { useToast } from '../components/common/ToastProvider';
import type { StyleProject } from '@fashionai/shared';

const ACTIVE_STYLE_KEY = 'jewelry_active_style_id';
const REF_WRITE_DEBOUNCE_MS = 400;

interface ActiveStyleContextValue {
  /** 当前活跃款式的完整信息 */
  activeStyleProject: StyleProject | null;
  /** 当前活跃款式 ID */
  activeStyleId: string | null;
  /** 当前首页选中的参考图 ID（已持久化到后端） */
  currentReferenceImageId: string | null;
  /** 设置当前首页选中的参考图（乐观更新 + 防抖落库） */
  setCurrentReferenceImageId: (imageId: string | null) => void;
  /** 给指定款式设置当前参考图，避免切项目时 React state 尚未同步导致写错项目 */
  setProjectReferenceImage: (projectId: string, imageId: string | null) => Promise<void>;
  /** 设置活跃款式（通过 ID 获取完整信息） */
  setActiveStyle: (projectId: string) => Promise<void>;
  /** 清除活跃款式 */
  clearActiveStyle: () => void;
  /** 上下文初始化是否完成 */
  isReady: boolean;
}

const ActiveStyleContext = createContext<ActiveStyleContextValue>({
  activeStyleProject: null,
  activeStyleId: null,
  currentReferenceImageId: null,
  setCurrentReferenceImageId: () => {},
  setProjectReferenceImage: async () => {},
  setActiveStyle: async () => {},
  clearActiveStyle: () => {},
  isReady: false,
});

export function ActiveStyleProvider({ children }: { children: ReactNode }) {
  const [activeStyleProject, setActiveStyleProject] = useState<StyleProject | null>(null);
  const [activeStyleId, setActiveStyleId] = useState<string | null>(null);
  const [currentReferenceImageId, setCurrentReferenceImageId] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);
  const toast = useToast();

  // 镜像 state 到 ref：flush 时读最新值，避免 setActiveStyle 切项目时写入错误的 projectId/imageId
  const activeStyleIdRef = useRef<string | null>(null);
  const currentReferenceImageIdRef = useRef<string | null>(null);
  useEffect(() => { activeStyleIdRef.current = activeStyleId; }, [activeStyleId]);
  useEffect(() => { currentReferenceImageIdRef.current = currentReferenceImageId; }, [currentReferenceImageId]);

  // 远端写入的防抖句柄。切换项目时立刻 flush，避免污染下一个项目。
  const writeTimerRef = useRef<number | null>(null);
  const lastWrittenRef = useRef<{ projectId: string; imageId: string | null } | null>(null);
  // 标记当前正在进行的 PATCH：stale 响应直接丢弃
  const inFlightWriteRef = useRef<{ projectId: string; imageId: string | null } | null>(null);

  // 远端写入函数（带去重，避免连续两次 PATCH 同一份值）
  const flushReferenceWrite = useCallback(
    (projectId: string, imageId: string | null) => {
      const last = lastWrittenRef.current;
      if (last && last.projectId === projectId && last.imageId === imageId) {
        return;
      }
      inFlightWriteRef.current = { projectId, imageId };
      setActiveReferenceImage(projectId, imageId)
        .then(() => {
          // 期间用户又改了值 → 不要覆盖 lastWrittenRef，让下一次 flush 重新打
          if (inFlightWriteRef.current?.projectId === projectId
              && inFlightWriteRef.current?.imageId === imageId) {
            lastWrittenRef.current = { projectId, imageId };
          }
        })
        .catch((err) => {
          const status = err?.statusCode ?? err?.status;
          if (status && status !== 401) {
            toast.warn('参考图同步失败，下次重连时再试');
          }
        });
    },
    [toast],
  );

  // 初始化：从 localStorage 恢复活跃款式 + 远端的活跃参考图
  useEffect(() => {
    const savedId = localStorage.getItem(ACTIVE_STYLE_KEY);
    if (!savedId) {
      setIsReady(true);
      return;
    }
    let cancelled = false;
    getStyleProject(savedId)
      .then((res) => {
        if (cancelled) return;
        const project = unwrapApiData<StyleProject | null>(res);
        if (project) {
          setActiveStyleId(savedId);
          setActiveStyleProject(project);
          // 远端值优先
          const remoteRef = project.activeReferenceImageId ?? null;
          if (remoteRef) {
            setCurrentReferenceImageId(remoteRef);
            lastWrittenRef.current = { projectId: savedId, imageId: remoteRef };
          }
        } else {
          localStorage.removeItem(ACTIVE_STYLE_KEY);
          toast.warn('上次选择的款式已不存在，请重新选择');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        localStorage.removeItem(ACTIVE_STYLE_KEY);
        const status = err?.statusCode ?? err?.status;
        if (status && status !== 401) {
          toast.error('恢复上次款式失败，请重新进入');
        }
      })
      .finally(() => {
        if (!cancelled) setIsReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [toast]);

  const setActiveStyle = useCallback(
    async (projectId: string) => {
      // 切项目前，先把旧项目未落库的参考图写盘（用 ref 读最新值，避免闭包陈旧）
      if (writeTimerRef.current) {
        window.clearTimeout(writeTimerRef.current);
        writeTimerRef.current = null;
        const oldId = activeStyleIdRef.current;
        if (oldId) {
          flushReferenceWrite(oldId, currentReferenceImageIdRef.current);
        }
      }
      try {
        const res = await getStyleProject(projectId);
        const project = unwrapApiData<StyleProject | null>(res);
        if (project) {
          setActiveStyleId(projectId);
          setActiveStyleProject(project);
          const remoteRef = project.activeReferenceImageId ?? null;
          setCurrentReferenceImageId(remoteRef);
          lastWrittenRef.current = remoteRef
            ? { projectId, imageId: remoteRef }
            : null;
          localStorage.setItem(ACTIVE_STYLE_KEY, projectId);
        } else {
          toast.warn('该款式不存在或已被删除');
          clearActiveStyleInternal();
        }
      } catch (err) {
        const status = (err as any)?.statusCode ?? (err as any)?.status;
        if (status && status !== 401) {
          toast.error('切换款式失败，请稍后重试');
        }
        clearActiveStyleInternal();
      }
    },
    [flushReferenceWrite, toast],
  );

  const clearActiveStyleInternal = useCallback(() => {
    if (writeTimerRef.current) {
      window.clearTimeout(writeTimerRef.current);
      writeTimerRef.current = null;
    }
    setActiveStyleId(null);
    setActiveStyleProject(null);
    setCurrentReferenceImageId(null);
    lastWrittenRef.current = null;
    inFlightWriteRef.current = null;
    localStorage.removeItem(ACTIVE_STYLE_KEY);
  }, []);

  const clearActiveStyle = useCallback(() => {
    clearActiveStyleInternal();
  }, [clearActiveStyleInternal]);

  // 暴露给 Provider 内的 setter：乐观更新 + 防抖落库
  const setCurrentReferenceImageIdWithPersist = useCallback(
    (imageId: string | null) => {
      setCurrentReferenceImageId(imageId);
      if (!activeStyleId) return;
      if (writeTimerRef.current) {
        window.clearTimeout(writeTimerRef.current);
      }
      writeTimerRef.current = window.setTimeout(() => {
        writeTimerRef.current = null;
        flushReferenceWrite(activeStyleId, imageId);
      }, REF_WRITE_DEBOUNCE_MS);
    },
    [activeStyleId, flushReferenceWrite],
  );

  const setProjectReferenceImage = useCallback(
    async (projectId: string, imageId: string | null) => {
      if (writeTimerRef.current) {
        window.clearTimeout(writeTimerRef.current);
        writeTimerRef.current = null;
      }
      await setActiveReferenceImage(projectId, imageId);
      lastWrittenRef.current = { projectId, imageId };
      inFlightWriteRef.current = null;
      if (activeStyleIdRef.current === projectId) {
        setCurrentReferenceImageId(imageId);
        setActiveStyleProject((project) => (
          project?.id === projectId ? { ...project, activeReferenceImageId: imageId } : project
        ));
      }
    },
    [],
  );

  // 镜像 flushReferenceWrite 到 ref：卸载 cleanup 读 ref 而非闭包，避免 deps 包含它导致 effect 重订阅
  const flushReferenceWriteRef = useRef(flushReferenceWrite);
  useEffect(() => { flushReferenceWriteRef.current = flushReferenceWrite; }, [flushReferenceWrite]);

  // 卸载时把未落库的数据 flush 一次
  // 空 deps：只在 Provider 真正卸载时跑一次 cleanup（StrictMode mount-unmount-mount 周期中间的 unmount 也会跑，但幂等无害）
  useEffect(() => {
    return () => {
      const finalProjectId = activeStyleIdRef.current;
      if (writeTimerRef.current && finalProjectId) {
        window.clearTimeout(writeTimerRef.current);
        writeTimerRef.current = null;
        flushReferenceWriteRef.current(finalProjectId, currentReferenceImageIdRef.current);
      }
    };
  }, []);

  const value = useMemo(
    () => ({
      activeStyleProject,
      activeStyleId,
      currentReferenceImageId,
      setCurrentReferenceImageId: setCurrentReferenceImageIdWithPersist,
      setProjectReferenceImage,
      setActiveStyle,
      clearActiveStyle,
      isReady,
    }),
    [
      activeStyleProject,
      activeStyleId,
      currentReferenceImageId,
      setCurrentReferenceImageIdWithPersist,
      setProjectReferenceImage,
      setActiveStyle,
      clearActiveStyle,
      isReady,
    ],
  );

  return (
    <ActiveStyleContext.Provider value={value}>{children}</ActiveStyleContext.Provider>
  );
}

export function useActiveStyle() {
  return useContext(ActiveStyleContext);
}
