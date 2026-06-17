import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { IsBoolean, IsIn, IsInt, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { FeaturePricingService } from '../common/feature-pricing.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AdminRolesGuard } from '../common/guards/admin-roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../common/types/auth-user';

const FEATURE_KEYS = [
  'ai_analyze',
  'recolor',
  'reshape',
  'add_element',
  'change_material',
  'fusion',
  'series',
  'model_asset',
  'try_on',
  'image_hd',
  'three_view',
  'sample_style_view',
  'sample_line_view',
  'sample_factory_data',
  'pattern_asset',
  'selection_business_analysis',
  'selection_competitor',
] as const;

class UpsertFeaturePricingDto {
  @IsString()
  @IsIn(FEATURE_KEYS as unknown as string[])
  featureKey!: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  displayName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10000)
  pointsCost?: number;

  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

/**
 * 后台管理：功能积分定价（用户核心需求 #2）
 * GET    /admin/feature-pricing     列出全部
 * PATCH  /admin/feature-pricing     新增或更新某项
 * DELETE /admin/feature-pricing/:featureKey  删除（恢复默认）
 */
@Controller('admin/feature-pricing')
@UseGuards(JwtAuthGuard, AdminRolesGuard)
export class FeaturePricingController {
  constructor(private readonly featurePricing: FeaturePricingService) {}

  @Get()
  list() {
    return this.featurePricing.listAll();
  }

  @Patch()
  upsert(@Body() dto: UpsertFeaturePricingDto, @CurrentUser() user: AuthenticatedUser) {
    return this.featurePricing.upsert({
      ...dto,
      updatedBy: user.username || user.phone || String(user.id),
    });
  }

  @Delete(':featureKey')
  remove(@Param('featureKey') featureKey: string) {
    return this.featurePricing.remove(featureKey);
  }
}
