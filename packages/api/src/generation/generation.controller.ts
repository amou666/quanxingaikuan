import { Controller, Post, Get, Param, Body, Query, UseGuards } from '@nestjs/common';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsArray,
  IsObject,
  IsIn,
  ValidateNested,
  IsNumber,
  Min,
  Max,
  MaxLength,
  IsBoolean,
} from 'class-validator';
import { Type } from 'class-transformer';
import { Throttle } from '@nestjs/throttler';
import { GenerationService } from './generation.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../common/types/auth-user';

const VALID_FEATURES = [
  'recolor',
  'reshape',
  'add_element',
  'change_material',
  'fusion',
  'series',
  'model_asset',
  'try_on',
  'image_hd',
  'jewelry_series',
  'jewelry_photoshoot',
  'three_view',
  'sample_style_view',
  'sample_line_view',
] as const;
const VALID_GENDERS = ['men', 'women', 'boys', 'girls', 'unisex'] as const;

/**
 * S4 修复：深层验证 generationOptions。
 * 之前只校验 IsObject()，未验证内部字段。
 */
class GenerationOptionsDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  userRequirements?: string;

  @IsOptional()
  @IsString()
  mode?: string;

  @IsOptional()
  @IsBoolean()
  autoAnalyzed?: boolean;

  @IsOptional()
  @IsObject()
  analysis?: Record<string, any>;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  analysisSummary?: string;

  @IsOptional()
  @IsString()
  businessGoal?: string;

  @IsOptional()
  @IsString()
  targetFamily?: string;

  @IsOptional()
  @IsString()
  reshapeIntent?: string;

  @IsOptional()
  @IsString()
  addElementIntent?: string;

  @IsOptional()
  @IsString()
  addManualType?: string;

  @IsOptional()
  @IsString()
  patternSource?: string;

  @IsOptional()
  @IsString()
  patternPosition?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  patternDescription?: string;

  @IsOptional()
  @IsString()
  selectedPattern?: string;

  @IsOptional()
  @IsString()
  patternFusionMode?: string;

  @IsOptional()
  @IsString()
  patternIntensity?: string;

  @IsOptional()
  @IsBoolean()
  hasPatternReference?: boolean;

  @IsOptional()
  @IsBoolean()
  patternAttachMode?: boolean;

  @IsOptional()
  @IsObject()
  patternPlacement?: { x?: number; y?: number; scale?: number };

  @IsOptional()
  @IsArray()
  fusionRatios?: Array<{ a?: number; b?: number }>;

  @IsOptional()
  @IsNumber()
  @Min(10)
  @Max(90)
  fusionBlendA?: number;

  @IsOptional()
  @IsString()
  fusionBodySource?: string;

  @IsOptional()
  @IsString()
  fusionGemSource?: string;

  @IsOptional()
  @IsString()
  fusionChainSource?: string;

  @IsOptional()
  @IsString()
  bossPlan?: string;

  @IsOptional()
  @IsString()
  market?: string;

  @IsOptional()
  @IsString()
  priceBand?: string;

  @IsOptional()
  @IsString()
  costLevel?: string;

  @IsOptional()
  @IsString()
  variation?: string;

  @IsOptional()
  @IsString()
  seriesDirection?: string;

  @IsOptional()
  @IsString()
  seriesVariation?: string;

  @IsOptional()
  @IsString()
  seriesChannel?: string;

  @IsOptional()
  @IsString()
  seriesPriceBand?: string;

  @IsOptional()
  @IsString()
  seriesAudience?: string;

  @IsOptional()
  @IsString()
  seriesSeason?: string;

  @IsOptional()
  @IsString()
  seriesCostLevel?: string;

  @IsOptional()
  @IsString()
  seriesHookType?: string;

  @IsOptional()
  @IsString()
  seriesAssortment?: string;

  @IsOptional()
  @IsString()
  seriesMix?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  seriesRoles?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  targetMaterials?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  preserveItems?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  changeItems?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  sellingPoints?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  targetColors?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  excludedFamilies?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  selectedVariantDescriptions?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  sellingPointDirections?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  elementLabels?: string[];

  @IsOptional()
  @IsObject()
  modelAsset?: Record<string, any>;

  @IsOptional()
  @IsObject()
  tryOn?: Record<string, any>;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  photoshootScenes?: string[];

  @IsOptional()
  @IsString()
  photoshootFidelity?: string;

  @IsOptional()
  @IsString()
  photoshootStylePreset?: string;

  @IsOptional()
  @IsString()
  jewelryMode?: string;

  @IsOptional()
  @IsString()
  jewelryDirection?: string;

  @IsOptional()
  @IsString()
  jewelryVariation?: string;

  @IsOptional()
  @IsString()
  jewelryChannel?: string;

  @IsOptional()
  @IsString()
  jewelryPriceBand?: string;

  @IsOptional()
  @IsString()
  jewelryAudience?: string;

  @IsOptional()
  @IsString()
  jewelryCostLevel?: string;

  @IsOptional()
  @IsString()
  jewelryHookType?: string;

  @IsOptional()
  @IsString()
  jewelryStructure?: string;

  @IsOptional()
  @IsString()
  jewelryGemstone?: string;

  @IsOptional()
  @IsString()
  jewelryCraft?: string;

  @IsOptional()
  @IsString()
  jewelrySceneStyle?: string;

  @IsOptional()
  @IsString()
  jewelryWorkflowVersion?: string;
}

class CreateTaskDto {
  @IsString()
  @IsIn(VALID_FEATURES as unknown as string[])
  feature!: string;

  @IsString()
  @IsNotEmpty()
  category!: string;

  @IsOptional()
  @IsString()
  material?: string;

  @IsOptional()
  @IsString()
  salesGoal?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  requirements?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => GenerationOptionsDto)
  generationOptions?: GenerationOptionsDto;

  @IsString()
  @IsNotEmpty()
  referenceImageId!: string;

  @IsOptional()
  @IsString()
  secondaryImageId?: string;

  @IsOptional()
  @IsString()
  styleProjectId?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  generatedVariants?: string[];

  @IsOptional()
  @IsString()
  @IsIn(VALID_GENDERS as unknown as string[])
  genderGroup?: string;
}

class AiAnalyzeDto {
  @IsOptional()
  @IsString()
  @IsIn(['reshape', 'add_element'])
  purpose?: string;

  @IsOptional()
  @IsString()
  @IsIn(VALID_GENDERS as unknown as string[])
  genderGroup?: string;

  @IsString()
  @IsNotEmpty()
  category!: string;

  @IsOptional()
  @IsString()
  material?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  requirements?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  selectedStyles?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  selectedCategories?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  selectedScenes?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  selectedMaterials?: string[];
}

class SalesCopyDto {
  @IsString()
  @IsNotEmpty()
  imageId!: string;

  @IsOptional()
  @IsString()
  audience?: string;

  @IsOptional()
  @IsString()
  channel?: string;
}

@Controller('generation')
@UseGuards(JwtAuthGuard)
export class GenerationController {
  constructor(private generationService: GenerationService) {}

  /**
   * AI 智能分析（改版型/加卖点）。
   * S2 修复：每用户每分钟最多 10 次。
   */
  @Post('ai-analyze')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async aiAnalyze(@Body() dto: AiAnalyzeDto, @CurrentUser() user: AuthenticatedUser) {
    return this.generationService.aiAnalyzeVariants(user.id, dto);
  }

  /**
   * S2 修复：创建任务限流。
   * 每个用户每分钟最多 5 次生成任务。
   */
  @Post('tasks')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async createTask(@Body() dto: CreateTaskDto, @CurrentUser() user: AuthenticatedUser) {
    return this.generationService.createTask(user.id, dto);
  }

  @Post('sales-copy')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async salesCopy(@Body() dto: SalesCopyDto, @CurrentUser() user: AuthenticatedUser) {
    return this.generationService.generateSalesCopy(user.id, dto);
  }

  @Get('tasks')
  async listTasks(
    @CurrentUser() user: AuthenticatedUser,
    @Query('status') status?: string,
    @Query('page') page: number = 1,
    @Query('pageSize') pageSize: number = 20,
    @Query('styleProjectId') styleProjectId?: string,
  ) {
    return this.generationService.listTasks(user.id, status, page, pageSize, styleProjectId);
  }

  @Get('tasks/:id')
  async getTask(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.generationService.getTask(id, user.id);
  }

  @Post('tasks/:id/refund')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async refund(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.generationService.refundTask(id, user.id);
  }
}
