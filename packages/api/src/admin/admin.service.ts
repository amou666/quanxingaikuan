import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaginationHelper } from '../common/pagination.helper';

@Injectable()
export class AdminService {
  constructor(
    private prisma: PrismaService,
    private pagination: PaginationHelper,
  ) {}

  async getDashboard() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [users, todayRechargeResult, todayTasks, succeeded, failed, pointsConsumedResult] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.pointsTransaction.aggregate({
        where: {
          action: { in: ['register_gift', 'admin_add'] },
          createdAt: { gte: today },
        },
        _sum: { amount: true },
      }),
      this.prisma.generationTask.count({
        where: { createdAt: { gte: today } },
      }),
      this.prisma.generationTask.count({
        where: { status: 'succeeded', createdAt: { gte: today } },
      }),
      this.prisma.generationTask.count({
        where: { status: 'failed', createdAt: { gte: today } },
      }),
      this.prisma.pointsTransaction.aggregate({
        where: {
          action: 'task_consume',
          createdAt: { gte: today },
        },
        _sum: { amount: true },
      }),
    ]);

    return {
      users,
      todayRecharge: todayRechargeResult._sum.amount || 0,
      todayTasks,
      succeeded,
      failed,
      pointsConsumed: pointsConsumedResult._sum.amount || 0,
    };
  }

  async getUsers(page: number, pageSize: number, search?: string) {
    const p = this.pagination.normalize({ page, pageSize });
    const where: any = {};
    if (search) {
      where.OR = [
        { phone: { contains: search } },
        { nickname: { contains: search } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: p.skip,
        take: p.take,
      }),
      this.prisma.user.count({ where }),
    ]);

    return this.pagination.result(items, total, p);
  }

  async addPoints(userId: number, amount: number, reason?: string) {
    if (!amount || amount <= 0) {
      throw new BadRequestException('Amount must be positive');
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const description = reason?.trim() || `管理员手动充值 ${amount} 积分`;

    const updatedUser = await this.prisma.$transaction(async (tx) => {
      const u = await tx.user.update({
        where: { id: userId },
        data: { pointsBalance: { increment: amount } },
      });

      await tx.pointsTransaction.create({
        data: {
          userId,
          action: 'admin_add',
          amount,
          balanceAfter: u.pointsBalance,
          description,
        },
      });

      return u;
    });

    return updatedUser;
  }

  async getTasks(page: number, pageSize: number, status?: string, feature?: string) {
    const p = this.pagination.normalize({ page, pageSize });
    const where: any = {};
    if (status) where.status = status;
    if (feature) where.feature = feature;

    const [items, total] = await Promise.all([
      this.prisma.generationTask.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: p.skip,
        take: p.take,
        include: { referenceImage: true, resultImage: true },
      }),
      this.prisma.generationTask.count({ where }),
    ]);

    return this.pagination.result(items, total, p);
  }

  async getImages(page: number, pageSize: number, type?: string) {
    const p = this.pagination.normalize({ page, pageSize });
    const where: any = {};
    if (type === 'uploaded' || type === 'generated') where.type = type;

    const [items, total] = await Promise.all([
      this.prisma.image.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: p.skip,
        take: p.take,
      }),
      this.prisma.image.count({ where }),
    ]);

    return this.pagination.result(items, total, p);
  }

  async getModels() {
    const models = await this.prisma.modelConfig.findMany({ orderBy: { id: 'asc' } });
    return models.map((model) => ({
      ...model,
      keyConfigured: this.isProviderKeyConfigured(model.provider),
    }));
  }

  private isProviderKeyConfigured(provider: string) {
    const normalized = provider.trim().toLowerCase();
    if (normalized === 'apiyi') return Boolean(process.env.APIYI_API_KEY);
    if (normalized === 'toapis') return Boolean(process.env.TOAPIS_API_KEY);
    if (normalized === 'custom') return Boolean(process.env.CUSTOM_API_KEY);
    return false;
  }

  async updateModel(id: number, data: { isEnabled?: boolean; costPerCall?: number }) {
    const model = await this.prisma.modelConfig.findUnique({ where: { id } });
    if (!model) {
      throw new NotFoundException('Model not found');
    }

    if (data.isEnabled === true) {
      return this.prisma.$transaction(async (tx) => {
        await tx.modelConfig.updateMany({
          where: {
            type: model.type,
            id: { not: id },
          },
          data: { isEnabled: false },
        });

        return tx.modelConfig.update({
          where: { id },
          data: {
            ...data,
            isEnabled: true,
          },
        });
      });
    }

    return this.prisma.modelConfig.update({
      where: { id },
      data,
    });
  }

  // ============ Option Config ============

  async getOptions(type?: string, enabledOnly = false) {
    const where: any = {};
    if (type) where.type = type;
    if (enabledOnly) where.isEnabled = true;
    return this.prisma.optionConfig.findMany({
      where,
      orderBy: [{ type: 'asc' }, { sortOrder: 'asc' }],
    });
  }

  async createOption(data: { type: string; key: string; label: string; category?: string; sortOrder?: number }) {
    return this.prisma.optionConfig.create({ data });
  }

  async updateOption(id: number, data: { key?: string; label?: string; category?: string; sortOrder?: number; isEnabled?: boolean }) {
    const option = await this.prisma.optionConfig.findUnique({ where: { id } });
    if (!option) {
      throw new NotFoundException('Option not found');
    }
    return this.prisma.optionConfig.update({ where: { id }, data });
  }

  async deleteOption(id: number) {
    const option = await this.prisma.optionConfig.findUnique({ where: { id } });
    if (!option) {
      throw new NotFoundException('Option not found');
    }
    return this.prisma.optionConfig.delete({ where: { id } });
  }

  async seedOptions() {
    // Seed missing defaults. Existing rows are kept untouched so admin edits are preserved.
    const seeds: any[] = [];

    // Gender options
    const genderOptions = [
      { key: 'men', label: '男装' },
      { key: 'women', label: '女装' },
      { key: 'boys', label: '男童' },
      { key: 'girls', label: '女童' },
      { key: 'unisex', label: '中性款' },
    ];
    genderOptions.forEach((g, i) => {
      seeds.push({ type: 'gender', key: g.key, label: g.label, sortOrder: i });
    });

    // Category options
    const categoryOptions = [
      { key: 'top', label: '上装' },
      { key: 'bottom', label: '下装' },
      { key: 'dress', label: '裙装' },
      { key: 'set', label: '套装' },
      { key: 'outerwear', label: '外套' },
      { key: 'jumpsuit', label: '连体衣' },
      { key: 'underwear', label: '内衣' },
      { key: 'accessory', label: '配饰' },
    ];
    categoryOptions.forEach((c, i) => {
      seeds.push({ type: 'category', key: c.key, label: c.label, sortOrder: i });
    });

    // Material category options
    const materialCategories = [
      { key: 'natural', label: '天然纤维' },
      { key: 'sheer', label: '纱质/飘逸' },
      { key: 'pile', label: '绒面/质感' },
      { key: 'synthetic', label: '化纤/弹力' },
      { key: 'functional', label: '功能性面料' },
      { key: 'craft', label: '织法/工艺' },
    ];
    materialCategories.forEach((c, i) => {
      seeds.push({ type: 'material_category', key: c.key, label: c.label, sortOrder: i });
    });

    // Material options
    const materialOptions = [
      // 天然纤维
      { key: 'cotton', label: '棉', category: 'natural' },
      { key: 'linen', label: '亚麻', category: 'natural' },
      { key: 'hemp', label: '麻', category: 'natural' },
      { key: 'silk', label: '真丝', category: 'natural' },
      { key: 'cashmere', label: '羊绒', category: 'natural' },
      { key: 'wool', label: '羊毛', category: 'natural' },
      { key: 'woolen', label: '毛呢', category: 'natural' },
      // 纱质/飘逸
      { key: 'chiffon', label: '雪纺', category: 'sheer' },
      { key: 'lace', label: '蕾丝', category: 'sheer' },
      { key: 'organza', label: '欧根纱', category: 'sheer' },
      { key: 'mesh', label: '网纱', category: 'sheer' },
      { key: 'satin', label: '绸缎', category: 'sheer' },
      // 绒面/质感
      { key: 'velvet', label: '天鹅绒', category: 'pile' },
      { key: 'corduroy', label: '灯芯绒', category: 'pile' },
      { key: 'flannel', label: '法兰绒', category: 'pile' },
      { key: 'suede', label: '麂皮', category: 'pile' },
      { key: 'leather', label: '皮革', category: 'pile' },
      // 化纤/弹力
      { key: 'polyester', label: '涤纶', category: 'synthetic' },
      { key: 'nylon', label: '尼龙', category: 'synthetic' },
      { key: 'chinlon', label: '锦纶', category: 'synthetic' },
      { key: 'spandex', label: '氨纶', category: 'synthetic' },
      { key: 'modal', label: '莫代尔', category: 'synthetic' },
      { key: 'tencel', label: '天丝', category: 'synthetic' },
      { key: 'acetate', label: '醋酸', category: 'synthetic' },
      // 功能性面料
      { key: 'fleece', label: '摇粒绒', category: 'functional' },
      { key: 'waterproof', label: '防水布', category: 'functional' },
      { key: 'canvas', label: '帆布', category: 'functional' },
      { key: 'quilted', label: '绗棉', category: 'functional' },
      // 织法/工艺
      { key: 'knit', label: '针织', category: 'craft' },
      { key: 'woven', label: '梭织', category: 'craft' },
      { key: 'denim', label: '牛仔', category: 'craft' },
    ];
    materialOptions.forEach((m, i) => {
      seeds.push({ type: 'material', key: m.key, label: m.label, category: m.category, sortOrder: i });
    });

    const pushSeriesOptions = (type: string, items: Array<{ key: string; label: string; prompt: string }>, offset = 0) => {
      items.forEach((item, index) => {
        seeds.push({
          type,
          key: item.key,
          label: item.label,
          category: item.prompt,
          sortOrder: offset + index,
        });
      });
    };

    pushSeriesOptions('series_direction', [
      { key: 'ai', label: 'AI出爆款', prompt: 'AI根据母款的品类、材质、风格和卖点，自动扩展成一组更好卖的爆款方案。' },
      { key: 'commercial', label: '走量组合', prompt: '生成基础走量款、直播吸睛款、高级质感款、差异化卖点款，形成清晰货盘。' },
      { key: 'live', label: '直播爆款', prompt: '整体更适合直播间展示和成交，差异一眼能看懂，卖点明确但可生产。' },
      { key: 'premium', label: '高利润款', prompt: '整体更有质感，强调面料、剪裁、比例、细节工艺和高级配色。' },
      { key: 'scene', label: '场景系列', prompt: '围绕不同穿着场景扩展，比如日常、通勤、约会、度假或轻户外。' },
    ]);
    pushSeriesOptions('series_variation', [
      { key: 'stable', label: '稳一点', prompt: '变化幅度小，保留母款核心识别点，只做颜色、细节、长度、局部元素的轻微变化。' },
      { key: 'normal', label: '正常变化', prompt: '变化幅度适中，保留同系列感，同时在版型、细节、卖点和风格上做清晰差异。' },
      { key: 'bold', label: '大胆一点', prompt: '变化幅度更大，可以做明显版型、局部结构、材质拼接和风格方向变化，但仍要像同一系列。' },
    ]);
    pushSeriesOptions('series_channel', [
      { key: '', label: '不指定', prompt: '' },
      { key: 'auto', label: 'AI判断', prompt: 'Sales channel: let AI choose the best commercial channel based on the garment category, style, material, and likely buyer behavior.' },
      { key: 'livestream', label: '直播间', prompt: 'Target channel: livestream selling. Each design needs a clear camera-visible selling point that can be explained within 10 seconds.' },
      { key: 'taobao', label: '淘宝主图', prompt: 'Target channel: Taobao ecommerce. Prioritize clean product image appeal, searchable style logic, and strong first-image conversion.' },
      { key: 'pdd', label: '拼多多走量', prompt: 'Target channel: value-driven volume sales. Prioritize low production risk, easy acceptance, and strong price-performance feeling.' },
      { key: 'xiaohongshu', label: '小红书种草', prompt: 'Target channel: lifestyle seeding. Prioritize styling scene, photogenic detail, outfit mood, and shareable visual hook.' },
      { key: 'wholesale', label: '批发档口', prompt: 'Target channel: wholesale market. Prioritize fast sample making, broad buyer acceptance, clear SKU spread, and manufacturable details.' },
    ]);
    pushSeriesOptions('series_price_band', [
      { key: '', label: '不指定', prompt: '' },
      { key: 'auto', label: 'AI判断', prompt: 'Price strategy: let AI choose the best price band based on the garment, production complexity, and commercial positioning.' },
      { key: 'traffic', label: '低价引流', prompt: 'Price strategy: traffic entry item. Keep details simple, cost controlled, and visual value higher than production cost.' },
      { key: 'volume', label: '中价走量', prompt: 'Price strategy: mid-price volume. Balance strong commercial appeal, cost safety, and visible but not expensive details.' },
      { key: 'margin', label: '利润款', prompt: 'Price strategy: higher margin item. Improve perceived quality through fabric texture, tailoring, detail, and color logic.' },
      { key: 'premium', label: '高价质感', prompt: 'Price strategy: premium look. Emphasize refined material, restrained details, better silhouette, and sophisticated styling.' },
    ]);
    pushSeriesOptions('series_audience', [
      { key: '', label: '不指定', prompt: '' },
      { key: 'auto', label: 'AI判断', prompt: 'Audience: let AI choose the best customer group from the garment analysis.' },
      { key: 'young', label: '年轻甜酷', prompt: 'Audience: young sweet-cool buyers. Add youthful but not childish visual hooks.' },
      { key: 'commute', label: '通勤气质', prompt: 'Audience: commuting women. Prioritize slimming, neat proportion, refined detail, and daily styling.' },
      { key: 'plus_slim', label: '微胖显瘦', prompt: 'Audience: customers who care about slimming effect. Emphasize proportion, vertical lines, waist/shoulder balance, and comfortable fit.' },
      { key: 'mature', label: '成熟女装', prompt: 'Audience: mature womenswear buyers. Prioritize texture, elegance, body tolerance, and understated value.' },
      { key: 'casual', label: '休闲度假', prompt: 'Audience: casual or vacation wear. Prioritize relaxed mood, light styling scenes, and easy outfit matching.' },
    ]);
    pushSeriesOptions('series_season', [
      { key: '', label: '不指定', prompt: '' },
      { key: 'auto', label: 'AI判断', prompt: 'Season: choose based on the garment category, fabric, and visual style.' },
      { key: 'spring_summer', label: '春夏轻薄', prompt: 'Season: spring/summer. Use lighter fabric feeling, breathable details, fresh color logic, and comfortable silhouette.' },
      { key: 'autumn_winter', label: '秋冬厚实', prompt: 'Season: autumn/winter. Use warmer texture, layered feeling, denser fabric logic, and richer colors.' },
      { key: 'transitional', label: '换季过渡', prompt: 'Season: transitional. Make the series wearable across temperature changes, with moderate fabric and layering-friendly design.' },
      { key: 'holiday', label: '活动节日', prompt: 'Season/event: campaign or holiday item. Add a stronger visual hook without making the garment hard to produce.' },
    ]);
    pushSeriesOptions('series_cost_level', [
      { key: '', label: '不指定', prompt: '' },
      { key: 'auto', label: 'AI判断', prompt: 'Cost and production constraint: let AI choose a reasonable production-cost strategy based on the garment and commercial plan.' },
      { key: 'safe', label: '普通工厂好做', prompt: 'Cost and production constraint: normal factories should be able to make it. Avoid complex construction and high-risk craft.' },
      { key: 'controlled', label: '严格控成本', prompt: 'Cost and production constraint: strictly control cost. Use simple pattern changes, color, trims, and low-risk details.' },
      { key: 'craft', label: '允许加工艺', prompt: 'Cost and production constraint: allow moderate craft such as embroidery, print, trim, or panel detail if it improves sales value.' },
      { key: 'texture', label: '面料升级', prompt: 'Cost and production constraint: allow fabric upgrade or material contrast to increase perceived value, but keep manufacturable.' },
    ]);
    pushSeriesOptions('series_hook_type', [
      { key: '', label: '不指定', prompt: '' },
      { key: 'auto', label: 'AI判断', prompt: 'Selling hook: let AI choose the strongest commercial hook for this garment.' },
      { key: 'slimming', label: '显瘦版型', prompt: 'Selling hook: slimming silhouette and better body proportion.' },
      { key: 'fabric', label: '面料质感', prompt: 'Selling hook: material texture, tactile value, and premium fabric feeling.' },
      { key: 'color', label: '颜色吸睛', prompt: 'Selling hook: commercially attractive color combinations and camera-friendly color logic.' },
      { key: 'detail', label: '局部设计点', prompt: 'Selling hook: one clear detail such as collar, sleeve, pocket, hem, trim, button, panel, print, or embroidery.' },
      { key: 'scene', label: '场景穿搭', prompt: 'Selling hook: clear outfit scene and lifestyle usage.' },
      { key: 'main_image', label: '主图冲击', prompt: 'Selling hook: stronger first-image impact while staying like a real product.' },
    ]);
    pushSeriesOptions('series_assortment', [
      { key: '', label: '不指定', prompt: '' },
      { key: 'auto', label: 'AI判断', prompt: 'Assortment structure: let AI choose the best 4-item assortment structure for this mother style and commercial direction.' },
      { key: 'balanced', label: '均衡货盘', prompt: 'Assortment structure: 1 traffic item, 1 livestream hero, 1 margin item, and 1 differentiated image item.' },
      { key: 'volume_first', label: '走量优先', prompt: 'Assortment structure: 2 volume sellers, 1 livestream hook item, and 1 safe differentiated item.' },
      { key: 'profit_first', label: '利润优先', prompt: 'Assortment structure: 1 stable traffic item, 2 margin items, and 1 premium image item.' },
      { key: 'scene_series', label: '场景系列', prompt: 'Assortment structure: 4 related styles for different wearing scenes while keeping the same product DNA.' },
    ]);

    let seeded = 0;
    for (const seed of seeds) {
      const existing = await this.prisma.optionConfig.findUnique({
        where: { type_key: { type: seed.type, key: seed.key } },
        select: { id: true },
      });
      if (existing) continue;
      await this.prisma.optionConfig.create({ data: seed });
      seeded += 1;
    }
    return { seeded, message: seeded > 0 ? `成功补齐 ${seeded} 条选项数据` : '选项已完整，无需补齐' };
  }
}
