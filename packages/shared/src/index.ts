// ============ Enums ============

export type GenerationFeature =
  | 'recolor'
  | 'reshape'
  | 'add_element'
  | 'change_material'
  | 'fusion'
  | 'series'
  | 'model_asset'
  | 'try_on'
  | 'image_hd'
  | 'jewelry_series'
  | 'jewelry_photoshoot'
  | 'three_view'
  | 'sample_style_view'
  | 'sample_line_view';

/**
 * 后台可配置的功能 key 列表（包含 'ai_analyze' 这种只触发、不入库的内部功能）。
 * 与后端 FeaturePricingService.DEFAULT_PRICING 保持一致。
 */
export type PricedFeatureKey =
  | 'ai_analyze'
  | 'recolor'
  | 'reshape'
  | 'add_element'
  | 'change_material'
  | 'fusion'
  | 'series'
  | 'model_asset'
  | 'try_on'
  | 'image_hd'
  | 'jewelry_series'
  | 'jewelry_photoshoot'
  | 'three_view'
  | 'sample_style_view'
  | 'sample_line_view'
  | 'sample_factory_data'
  | 'pattern_asset'
  | 'selection_business_analysis'
  | 'selection_competitor';

export type TaskStatus = 'queued' | 'processing' | 'succeeded' | 'failed' | 'refunded' | 'cancelled';

export type ImageType = 'uploaded' | 'generated';

export type BusinessDomain = 'fashion' | 'jewelry';

export type PointAction =
  | 'register_gift'
  | 'task_freeze'
  | 'task_consume'
  | 'task_refund'
  | 'admin_add'
  | 'analyze_consume';

export type GarmentCategory = 'top' | 'bottom' | 'dress' | 'set' | 'outerwear' | 'jumpsuit' | 'underwear' | 'accessory';

export type JewelryCategory = 'ring' | 'necklace' | 'earring' | 'bracelet' | 'brooch' | 'hair_accessory' | 'set';

export type ModelType = 'vision' | 'image_generation';

// ============ Interfaces ============

/**
 * A2 修复：user.id / userId 统一为 number（与 Prisma schema 一致）。
 * 之前定义为 string 与后端不一致，会导致隐藏的查询错误。
 */
export interface UserSummary {
  id: number;
  phone: string | null;
  username?: string | null;
  nickname: string | null;
  role?: string | null;
  businessDomain: BusinessDomain;
  status: string;
  pointsBalance: number;
  frozenPoints: number;
  createdAt: string;
  updatedAt: string;
}

export interface PointsTransaction {
  id: number;
  userId: number;
  action: PointAction | string;
  amount: number;
  balanceAfter: number;
  description: string;
  relatedTaskId: string | null;
  createdAt: string;
}

export interface GenerationTask {
  id: string;
  userId: number;
  businessDomain?: BusinessDomain;
  feature: GenerationFeature;
  category: string;
  material: string | null;
  salesGoal: string | null;
  requirements: string | null;
  status: TaskStatus;
  pointsCost: number;
  referenceImageId: string;
  secondaryImageId: string | null;
  styleProjectId: string | null;
  analysisResult: string | null;
  generationOptions?: Record<string, any> | string | null;
  generatedPrompt: string | null;
  resultImageId: string | null;
  modelUsed: string | null;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
  referenceImage?: ImageAsset;
  secondaryImage?: ImageAsset | null;
  resultImage?: ImageAsset | null;
}

export interface ImageAsset {
  id: string;
  userId: number;
  businessDomain?: BusinessDomain;
  type: ImageType;
  originalName: string | null;
  filePath: string;
  thumbPath?: string | null;
  previewPath?: string | null;
  width?: number | null;
  height?: number | null;
  category: string | null;
  analysisResult: string | null;
  sourceTaskId: string | null;
  styleProjectId: string | null;
  role: string | null;
  mimeType: string | null;
  createdAt: string;
  styleProject?: {
    id: string;
    name: string;
  } | null;
}

export interface StyleProject {
  id: string;
  userId: number;
  businessDomain?: BusinessDomain;
  name: string;
  folderPath?: string | null;
  coverImageId: string | null;
  rootImageId: string | null;
  category: string | null;
  material: string | null;
  styleNo?: string | null;
  season?: string | null;
  workflowStatus?: string | null;
  tags?: string[] | string | null;
  activeReferenceImageId?: string | null;
  workbenchState?: Record<string, any> | null;
  createdAt: string;
  updatedAt: string;
  images?: ImageAsset[];
  tasks?: GenerationTask[];
  rootImage?: ImageAsset | null;
  coverImage?: ImageAsset | null;
  _count?: {
    images: number;
    tasks: number;
  };
}

export interface ModelConfig {
  id: number;
  name: string;
  provider: string;
  type: ModelType;
  endpoint: string;
  costPerCall: number;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardStats {
  users: number;
  todayRecharge: number;
  todayTasks: number;
  succeeded: number;
  failed: number;
  pointsConsumed: number;
}

export interface AnalysisResult {
  category: GarmentCategory;
  silhouette: string;
  color: string;
  material: string;
  style: string;
  elements: string[];
  modifiableParts: string[];
  recommendedElements: string[];
  recommendedColors?: string[];
  stylingElements?: string[];
  modelSuggestions?: string[];
  sceneSuggestions?: string[];
  summary: string;
}

export interface CreateTaskInput {
  feature: GenerationFeature;
  category: string;
  material?: string;
  salesGoal?: string;
  requirements?: string;
  referenceImageId: string;
  secondaryImageId?: string;
  styleProjectId?: string;
  generationOptions?: Record<string, any>;
  genderGroup?: string;
}

export interface JewelryGenerationOptions {
  jewelryWorkflowVersion?: string;
  preserveItems?: string[];
  changeItems?: string[];
  sellingPoints?: string[];
  market?: string;
  priceBand?: string;
  costLevel?: string;
  photoshootScenes?: string[];
  photoshootFidelity?: string;
  seriesMix?: string;
  seriesRoles?: string[];
  fusionBodySource?: string;
  fusionGemSource?: string;
  fusionChainSource?: string;
}

export interface LoginInput {
  account: string;
  password: string;
}

export interface LoginResponse {
  user: UserSummary;
  token: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/**
 * 后台可配置的功能积分定价。
 * 后端 PATCH /admin/feature-pricing 时会返回此结构。
 */
export interface FeaturePricing {
  id: number;
  featureKey: PricedFeatureKey;
  displayName: string;
  description: string | null;
  pointsCost: number;
  isEnabled: boolean;
  sortOrder: number;
  updatedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FeaturePricingMap {
  [featureKey: string]: {
    pointsCost: number;
    isEnabled: boolean;
  };
}

// ============ PANTONE TCX ============

export { PANTONE_TCX_HEX, parsePantoneCode, getPantoneHex } from './pantone-tcx';
export {
  PANTONE_CATALOG,
  HUE_FAMILY_NAMES,
  hexToHsl,
  categorizeByHue,
  searchPantoneColors,
} from './pantone-catalog';
export type { PantoneColor } from './pantone-catalog';
