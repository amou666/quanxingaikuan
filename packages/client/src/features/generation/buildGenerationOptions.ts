import type { AddElementManualType, GenerationRequestOptions, PatternPlacement, PatternSource } from './types';

type PromptOption = {
  prompt?: string;
};

export type BuildGenerationOptionsParams = {
  feature: string;
  userRequirements: string;
  isRecolor: boolean;
  isAutoReshape: boolean;
  isAutoAddElement: boolean;
  isChangeMaterial: boolean;
  isFusion: boolean;
  isSeries: boolean;
  selectedColorFamily: string;
  targetColors: string[];
  autoReshapeIntent: string;
  autoAddElementIntent: string;
  changeMaterialSelection: string[];
  fusionBlendA: number;
  fusionRatios: Array<{ a: number; b: number }>;
  seriesAdvancedEnabled: boolean;
  selectedSeriesDirection: PromptOption;
  selectedSeriesVariation: PromptOption;
  selectedSeriesChannel: PromptOption;
  selectedSeriesPriceBand: PromptOption;
  selectedSeriesAudience: PromptOption;
  selectedSeriesSeason: PromptOption;
  selectedSeriesCostLevel: PromptOption;
  selectedSeriesHookType: PromptOption;
  selectedSeriesAssortment: PromptOption;
  selectedElementLabels: string[];
  addManualType: AddElementManualType;
  patternSource: PatternSource;
  patternPosition: string;
  patternDescription: string;
  selectedPatternLibrary: string;
  hasPatternReference: boolean;
  patternAttachMode: boolean;
  patternPlacement: PatternPlacement;
  silhouette: string;
  selectedVariants: number[];
  aiAnalysisResults: string[];
};

export function buildGenerationOptions(params: BuildGenerationOptionsParams): GenerationRequestOptions {
  const generationOptions: GenerationRequestOptions = {
    userRequirements: params.userRequirements || undefined,
  };

  if (params.isAutoReshape) {
    generationOptions.mode = 'auto';
    generationOptions.reshapeIntent = params.autoReshapeIntent.trim() || undefined;
  }

  if (params.isRecolor) {
    generationOptions.mode = 'palette';
    generationOptions.targetFamily = params.selectedColorFamily || '自定义颜色';
    generationOptions.targetColors = params.targetColors;
  }

  if (params.isAutoAddElement) {
    generationOptions.mode = 'auto';
    generationOptions.addElementIntent = params.autoAddElementIntent.trim() || undefined;
  } else if (params.isChangeMaterial) {
    generationOptions.mode = 'material_grid';
    generationOptions.targetMaterials = params.changeMaterialSelection;
  } else if (params.isFusion) {
    generationOptions.mode = 'fusion_grid';
    generationOptions.fusionBlendA = params.fusionBlendA;
    generationOptions.fusionRatios = params.fusionRatios;
  } else if (params.isSeries) {
    generationOptions.mode = 'series_grid';
    generationOptions.bossPlan = 'volume';
    generationOptions.seriesDirection = params.selectedSeriesDirection.prompt;
    generationOptions.seriesVariation = params.selectedSeriesVariation.prompt;
    if (params.seriesAdvancedEnabled) {
      if (params.selectedSeriesChannel.prompt) generationOptions.seriesChannel = params.selectedSeriesChannel.prompt;
      if (params.selectedSeriesPriceBand.prompt) generationOptions.seriesPriceBand = params.selectedSeriesPriceBand.prompt;
      if (params.selectedSeriesAudience.prompt) generationOptions.seriesAudience = params.selectedSeriesAudience.prompt;
      if (params.selectedSeriesSeason.prompt) generationOptions.seriesSeason = params.selectedSeriesSeason.prompt;
      if (params.selectedSeriesCostLevel.prompt) generationOptions.seriesCostLevel = params.selectedSeriesCostLevel.prompt;
      if (params.selectedSeriesHookType.prompt) generationOptions.seriesHookType = params.selectedSeriesHookType.prompt;
      if (params.selectedSeriesAssortment.prompt) generationOptions.seriesAssortment = params.selectedSeriesAssortment.prompt;
    }
  } else if (params.feature === 'add_element') {
    generationOptions.mode = 'manual';
    generationOptions.elementLabels = params.selectedElementLabels;
    generationOptions.addManualType = params.addManualType;
    generationOptions.patternSource = params.patternSource;
    generationOptions.patternPosition = params.patternPosition;
    generationOptions.patternDescription = params.patternDescription;
    generationOptions.selectedPattern = params.selectedPatternLibrary;
    generationOptions.hasPatternReference = params.hasPatternReference;
    generationOptions.patternAttachMode = params.patternAttachMode;
    generationOptions.patternPlacement = params.patternAttachMode ? params.patternPlacement : undefined;
  }

  if (params.feature === 'reshape' && !params.isAutoReshape && params.silhouette) {
    generationOptions.mode = 'manual';
    generationOptions.reshapeIntent = params.silhouette;
  }

  if (params.feature === 'reshape' && !params.isAutoReshape && params.selectedVariants.length > 0 && params.aiAnalysisResults.length > 0) {
    generationOptions.mode = 'variant_grid';
    generationOptions.selectedVariantDescriptions = params.selectedVariants
      .map((index) => params.aiAnalysisResults[index])
      .filter(Boolean);
  }

  return generationOptions;
}
