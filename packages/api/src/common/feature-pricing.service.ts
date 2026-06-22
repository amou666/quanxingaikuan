import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

type DefaultPricingItem = {
  featureKey: string;
  displayName: string;
  description: string;
  pointsCost: number;
  sortOrder: number;
};

export const DEFAULT_PRICING: DefaultPricingItem[] = [
  {
    featureKey: 'ai_analyze',
    displayName: 'AI 智能分析',
    description: '上传参考图后，AI 自动分析款式的颜色、版型、材质和卖点',
    pointsCost: 2,
    sortOrder: 0,
  },
  {
    featureKey: 'recolor',
    displayName: '换个颜色',
    description: '保留版型和材质感，生成多个适合售卖的配色方案',
    pointsCost: 5,
    sortOrder: 1,
  },
  {
    featureKey: 'reshape',
    displayName: '改个版型',
    description: '按人群、品类和材质重塑廓形，可一键自动改款',
    pointsCost: 10,
    sortOrder: 2,
  },
  {
    featureKey: 'add_element',
    displayName: '加个卖点',
    description: '在原款基础上增加设计点、图案、局部细节或卖点表达',
    pointsCost: 10,
    sortOrder: 3,
  },
  {
    featureKey: 'change_material',
    displayName: '换个材质',
    description: '保留版型和颜色，将面料更换为指定材质',
    pointsCost: 10,
    sortOrder: 4,
  },
  {
    featureKey: 'fusion',
    displayName: '两款合一',
    description: '上传 A/B 两个款，控制参考比例后生成融合款',
    pointsCost: 15,
    sortOrder: 5,
  },
  {
    featureKey: 'series',
    displayName: '一键出爆款',
    description: '围绕母款扩展走量款、直播款、高利润款和差异款',
    pointsCost: 30,
    sortOrder: 6,
  },
  {
    featureKey: 'model_asset',
    displayName: '生成模特',
    description: '生成单张可复用的真实模特参考图，并保存到项目模特分类',
    pointsCost: 5,
    sortOrder: 7,
  },
  {
    featureKey: 'try_on',
    displayName: '一键上身',
    description: '服装参考图 + 模特图，生成 2x2 四姿势模特上身组图',
    pointsCost: 20,
    sortOrder: 8,
  },
  {
    featureKey: 'image_hd',
    displayName: '图片变高清',
    description: '对提取单款图做 AI 高清重绘，并替换原图',
    pointsCost: 5,
    sortOrder: 9,
  },
  {
    featureKey: 'three_view',
    displayName: '三视图',
    description: '生成正面、侧面、背面的三视图，方便工厂打样',
    pointsCost: 10,
    sortOrder: 10,
  },
  {
    featureKey: 'jewelry_series',
    displayName: '首饰出系列款',
    description: '围绕首饰母款扩展走量款、直播款、高利润款和差异款',
    pointsCost: 30,
    sortOrder: 10,
  },
  {
    featureKey: 'jewelry_photoshoot',
    displayName: '首饰做实拍图',
    description: '首饰参考图生成盒装、支架、局部佩戴和电商主图四宫格',
    pointsCost: 20,
    sortOrder: 11,
  },
  {
    featureKey: 'sample_style_view',
    displayName: '打样包-款式三视图',
    description: '打样包中生成彩色款式三视图',
    pointsCost: 10,
    sortOrder: 12,
  },
  {
    featureKey: 'sample_line_view',
    displayName: '打样包-线稿三视图',
    description: '打样包中基于款式三视图生成黑白线稿三视图',
    pointsCost: 10,
    sortOrder: 13,
  },
  {
    featureKey: 'sample_factory_data',
    displayName: '打样包-工艺单资料',
    description: '打样包中生成工艺说明、尺寸表和打样资料初稿',
    pointsCost: 5,
    sortOrder: 14,
  },
  {
    featureKey: 'pattern_asset',
    displayName: 'AI 生成图案素材',
    description: '在图案参考融合中生成可用于服装图案融合的素材图',
    pointsCost: 5,
    sortOrder: 15,
  },
  {
    featureKey: 'selection_business_analysis',
    displayName: '选款综合分析',
    description: '选款看板中一次生成爆款评分、成本工艺风险和上架资料',
    pointsCost: 5,
    sortOrder: 20,
  },
  {
    featureKey: 'selection_competitor',
    displayName: '选款竞品对比',
    description: '选款看板中上传竞品图，与原款逐项对比并给出改款建议',
    pointsCost: 5,
    sortOrder: 21,
  },
];

const DEPRECATED_PRICING_KEYS = [
  'selection_score',
  'selection_cost_risk',
  'selection_listing',
];

@Injectable()
export class FeaturePricingService implements OnModuleInit {
  private readonly logger = new Logger(FeaturePricingService.name);
  private cache: Map<string, { pointsCost: number; isEnabled: boolean }> = new Map();

  constructor(private prisma: PrismaService) {}

  async onModuleInit() {
    await this.seedDefaults();
    await this.refreshCache();
  }

  private async seedDefaults() {
    await this.prisma.featurePricing.deleteMany({
      where: { featureKey: { in: DEPRECATED_PRICING_KEYS } },
    });

    const existing = await this.prisma.featurePricing.findMany({
      select: { featureKey: true },
    });
    const existingKeys = new Set(existing.map((item) => item.featureKey));
    const missing = DEFAULT_PRICING.filter((item) => !existingKeys.has(item.featureKey));

    if (missing.length === 0) {
      this.logger.log(`[FeaturePricing] 已存在 ${existing.length} 条配置，无需补种默认值`);
      return;
    }

    await this.prisma.featurePricing.createMany({
      data: missing.map((p) => ({ ...p, isEnabled: true })),
    });
    this.logger.log(`[FeaturePricing] 已补种 ${missing.length} 条默认定价`);
  }

  async refreshCache() {
    const all = await this.prisma.featurePricing.findMany();
    this.cache = new Map(
      all.map((p) => [p.featureKey, { pointsCost: p.pointsCost, isEnabled: p.isEnabled }]),
    );
  }

  getPointsCost(featureKey: string): number {
    const cached = this.cache.get(featureKey);
    if (cached) {
      if (!cached.isEnabled) {
        throw new BadRequestException(`功能 [${featureKey}] 已被管理员禁用`);
      }
      return cached.pointsCost;
    }
    const fallback = DEFAULT_PRICING.find((p) => p.featureKey === featureKey);
    if (!fallback) {
      throw new BadRequestException(`未知功能: ${featureKey}`);
    }
    return fallback.pointsCost;
  }

  isEnabled(featureKey: string): boolean {
    const cached = this.cache.get(featureKey);
    if (cached) return cached.isEnabled;
    return DEFAULT_PRICING.some((p) => p.featureKey === featureKey);
  }

  async listAll() {
    const stored = await this.prisma.featurePricing.findMany({ orderBy: { sortOrder: 'asc' } });
    const storedKeys = new Set(stored.map((p) => p.featureKey));
    const merged = [
      ...stored,
      ...DEFAULT_PRICING.filter((p) => !storedKeys.has(p.featureKey)).map((p, i) => ({
        id: 0,
        featureKey: p.featureKey,
        displayName: p.displayName,
        description: p.description,
        pointsCost: p.pointsCost,
        isEnabled: true,
        sortOrder: p.sortOrder ?? i,
        updatedBy: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })),
    ];
    return merged.sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async upsert(input: {
    featureKey: string;
    displayName?: string;
    description?: string;
    pointsCost?: number;
    isEnabled?: boolean;
    sortOrder?: number;
    updatedBy?: string;
  }) {
    if (input.pointsCost !== undefined && (input.pointsCost < 0 || input.pointsCost > 10000)) {
      throw new BadRequestException('pointsCost 必须在 0-10000 之间');
    }
    const existing = await this.prisma.featurePricing.findUnique({
      where: { featureKey: input.featureKey },
    });
    let result;
    if (existing) {
      result = await this.prisma.featurePricing.update({
        where: { featureKey: input.featureKey },
        data: {
          displayName: input.displayName ?? existing.displayName,
          description: input.description ?? existing.description,
          pointsCost: input.pointsCost ?? existing.pointsCost,
          isEnabled: input.isEnabled ?? existing.isEnabled,
          sortOrder: input.sortOrder ?? existing.sortOrder,
          updatedBy: input.updatedBy ?? existing.updatedBy,
        },
      });
    } else {
      const fallback = DEFAULT_PRICING.find((p) => p.featureKey === input.featureKey);
      if (!fallback) {
        throw new NotFoundException(`未知 featureKey: ${input.featureKey}`);
      }
      result = await this.prisma.featurePricing.create({
        data: {
          featureKey: input.featureKey,
          displayName: input.displayName ?? fallback.displayName,
          description: input.description ?? fallback.description,
          pointsCost: input.pointsCost ?? fallback.pointsCost,
          isEnabled: input.isEnabled ?? true,
          sortOrder: input.sortOrder ?? fallback.sortOrder,
          updatedBy: input.updatedBy ?? null,
        },
      });
    }
    await this.refreshCache();
    return result;
  }

  async remove(featureKey: string) {
    const existing = await this.prisma.featurePricing.findUnique({
      where: { featureKey },
    });
    if (!existing) {
      const fallback = DEFAULT_PRICING.find((p) => p.featureKey === featureKey);
      if (fallback) {
        await this.refreshCache();
        return { deleted: false, fallback: true };
      }
      throw new NotFoundException('定价记录不存在');
    }
    await this.prisma.featurePricing.delete({ where: { featureKey } });
    await this.refreshCache();
    return { deleted: true };
  }
}
