export function getFriendlyError(message: unknown, fallback = '操作失败，请稍后重试') {
  const text = String(message || '');
  const normalized = text.toLowerCase();

  if (
    normalized.includes('image generation timeout') ||
    normalized.includes('chat-based image generation timeout')
  ) {
    return '生图接口响应超时，请稍后重试';
  }
  if (
    normalized.includes('image generation api error') ||
    normalized.includes('chat-based image generation') ||
    normalized.includes('shell_api_error') ||
    normalized.includes('insufficient_user_quota') ||
    normalized.includes('preconsumedquota') ||
    /\b403\b/.test(normalized)
  ) {
    return '生图接口出错，请联系管理员';
  }
  if (normalized.includes('points') || normalized.includes('积分') || normalized.includes('quota')) {
    return '积分不够，请先充值';
  }
  if (normalized.includes('network') || normalized.includes('failed to fetch') || normalized.includes('timeout')) {
    return '网络不稳定，请稍后重试';
  }
  if (normalized.includes('unauthorized') || normalized.includes('forbidden') || normalized.includes('401')) {
    return '操作失败，请重新登录';
  }
  if (normalized.includes('clipboard') || normalized.includes('writetext')) {
    return '链接已生成，请手动复制';
  }

  return text || fallback;
}
