import { useEffect, useRef } from 'react';

export function usePolling(
  callback: () => Promise<void>,
  isActive: boolean,
  interval = 3000,
  options: {
    onError?: (error: unknown, failureCount: number) => void;
    resetOnSuccess?: boolean;
  } = {},
) {
  const savedCallback = useRef(callback);
  const savedOptions = useRef(options);
  const runningRef = useRef(false);
  const failureCountRef = useRef(0);
  savedCallback.current = callback;
  savedOptions.current = options;

  useEffect(() => {
    if (!isActive) {
      failureCountRef.current = 0;
      return;
    }

    const tick = async () => {
      if (runningRef.current) return;
      runningRef.current = true;
      try {
        await savedCallback.current();
        if (savedOptions.current.resetOnSuccess !== false) {
          failureCountRef.current = 0;
        }
      } catch (error) {
        failureCountRef.current += 1;
        savedOptions.current.onError?.(error, failureCountRef.current);
      } finally {
        runningRef.current = false;
      }
    };

    const id = setInterval(tick, interval);
    tick();
    return () => {
      clearInterval(id);
      runningRef.current = false;
    };
  }, [isActive, interval]);
}
