export const TERMINAL_TASK_STATUSES = ['succeeded', 'failed', 'refunded', 'cancelled', 'timeout'] as const;
export const SUCCESS_TASK_STATUSES = ['succeeded', 'completed', 'success'] as const;
export const FAILURE_TASK_STATUSES = ['failed', 'error', 'refunded', 'cancelled'] as const;

export type TerminalTaskStatus = (typeof TERMINAL_TASK_STATUSES)[number];

export function isTerminalTaskStatus(status?: string | null) {
  return TERMINAL_TASK_STATUSES.includes(status as TerminalTaskStatus);
}

export function isSuccessTaskStatus(status?: string | null) {
  return SUCCESS_TASK_STATUSES.includes(status as any);
}

export function isFailureTaskStatus(status?: string | null) {
  return FAILURE_TASK_STATUSES.includes(status as any);
}

export function normalizeTaskStatus(status?: string | null) {
  if (isSuccessTaskStatus(status)) return 'succeeded';
  if (status === 'error') return 'failed';
  return status || 'queued';
}
