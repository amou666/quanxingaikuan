import type { GenerationTask } from '@fashionai/shared';

type AnalysisLike = {
  category?: string | null;
  color?: string | null;
  material?: string | null;
  style?: string | null;
};

export const RECOLOR_RETAIN_TEXT = '版型、材质纹理、图案位置和细节';

export function parseAnalysisResult(value: unknown): AnalysisLike {
  if (!value) return {};
  if (typeof value === 'object') return value as AnalysisLike;
  if (typeof value !== 'string') return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function getTaskGenerationOptions(task?: Pick<GenerationTask, 'generationOptions'> | null): Record<string, any> {
  const options = task?.generationOptions;
  if (options && typeof options === 'object') return options;
  if (typeof options === 'string') {
    try {
      const parsed = JSON.parse(options);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}

export function getRecolorTargetColors(options: Record<string, any>): string[] {
  return Array.isArray(options.targetColors)
    ? options.targetColors.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : [];
}

export function formatTargetColors(colors: string[], fallback?: string | null): string {
  if (colors.length > 0) return colors.join('、');
  return fallback?.trim().replace(/^(目标颜色|目标色)\s*[:：]\s*/, '') || '';
}

export function getTaskOriginalColor(task: GenerationTask): string {
  return parseAnalysisResult(task.analysisResult).color?.trim() || '';
}
