import type { AnalysisResult as AnalysisResultBase, ImageAsset } from '@fashionai/shared';

export type AnalysisResult = AnalysisResultBase;

export type ReshapeAutoIntent = {
  label: string;
  prompt: string;
};

export type AddElementIntent = {
  label: string;
  prompt: string;
};

export type AddElementMode = 'auto' | 'manual';
export type AddElementManualType = 'element' | 'pattern';
export type PatternSource = 'ai' | 'upload' | 'library';

export type PatternPlacement = {
  x: number;
  y: number;
  scale: number;
};

export interface GenerationRequestOptions {
  mode?: string;
  userRequirements?: string;
  targetFamily?: string;
  targetColors?: string[];
  targetMaterials?: string[];
  excludedFamilies?: string[];
  reshapeIntent?: string;
  selectedVariantDescriptions?: string[];
  addElementIntent?: string;
  sellingPointDirections?: string[];
  elementLabels?: string[];
  detailPositions?: string[];
  craftCostLevel?: string;
  addManualType?: AddElementManualType;
  patternSource?: PatternSource;
  patternPosition?: string;
  patternDescription?: string;
  selectedPattern?: string;
  patternFusionMode?: string;
  patternIntensity?: string;
  hasPatternReference?: boolean;
  patternAttachMode?: boolean;
  patternPlacement?: PatternPlacement;
  fusionBlendA?: number;
  fusionRatios?: Array<{ a: number; b: number }>;
  seriesDirection?: string;
  seriesVariation?: string;
  seriesChannel?: string;
  seriesPriceBand?: string;
  seriesAudience?: string;
  seriesSeason?: string;
  seriesCostLevel?: string;
  seriesHookType?: string;
  seriesAssortment?: string;
  modelAsset?: {
    gender?: string;
    country?: string;
    age?: string;
    height?: string;
    hairstyle?: string;
    skinTone?: string;
    bodyType?: string;
    faceShape?: string;
    modelStyle?: string;
    scene?: string;
    realismDetails?: string;
    userNotes?: string;
  };
  tryOn?: {
    modelImageId?: string;
    scene?: string;
    stylingElements?: string[];
    userNotes?: string;
    outputLayout?: '2x2';
    poseCount?: number;
  };
  bossPlan?: 'volume' | 'live' | 'premium' | 'differentiated';
  continueFromImageId?: string;
  continueInstruction?: string;
}

export type GenderGroup = '' | 'men' | 'women' | 'boys' | 'girls' | 'unisex';

export interface GenerationWorkspaceCache {
  referenceImage: ImageAsset;
  secondaryImage: ImageAsset | null;
  analysis: AnalysisResult | null;
  genderGroup: GenderGroup;
  category: string;
  material: string;
  changeMaterialSelection: string[];
  requirements: string;
  selectedElements: string[];
  addElementMode: AddElementMode;
  addManualType: AddElementManualType;
  autoAddElementIntent: string;
  selectedAddElementQuick: string;
  autoAddElementSuggestions: AddElementIntent[];
  patternSource: PatternSource;
  patternPosition: string;
  patternDescription: string;
  selectedPatternLibrary: string;
  patternFusionMode: string;
  patternIntensity: string;
  addElementCostLevel: string;
  patternAttachMode: boolean;
  patternPlacement: PatternPlacement;
  silhouette: string;
  reshapeMode: 'manual' | 'auto';
  autoReshapeIntent: string;
  selectedAutoQuick: string;
  autoReshapeSuggestions: ReshapeAutoIntent[];
  fusionBlendA: number;
  seriesDirection: string;
  seriesVariation: string;
  seriesAdvancedEnabled: boolean;
  seriesChannel: string;
  seriesPriceBand: string;
  seriesAudience: string;
  seriesSeason: string;
  seriesCostLevel: string;
  seriesHookType: string;
  seriesAssortment: string;
  tryOnGender: string;
  tryOnCountry: string;
  tryOnAge: string;
  tryOnHeight: string;
  tryOnHairstyle: string;
  tryOnSkinTone: string;
  tryOnBodyType: string;
  tryOnFaceShape: string;
  tryOnModelStyle: string;
  tryOnScene: string;
  tryOnStylingElements: string[];
  tryOnRealismDetails: string;
  selectedColorFamily: string;
  customTargetColor: string;
  taskId: string | null;
  taskFeature: string | null;
  taskStatus: string;
  taskResult: any;
  perFeatureTasks?: Record<
    string,
    {
      taskId: string | null;
      taskStatus: string;
      taskResult: any;
      syncFailureCount?: number;
      syncError?: string | null;
    }
  >;
  aiAnalysisResults: string[];
  selectedVariants: number[];
  selectedStyles: string[];
  selectedCategories: string[];
  selectedScenes: string[];
  selectedMaterials: string[];
  diversityExpanded: boolean;
}
