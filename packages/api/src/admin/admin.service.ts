import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaginationHelper } from '../common/pagination.helper';
import { ApiKeyVaultService } from '../common/api-key-vault.service';
import { randomBytes, scrypt as scryptCallback } from 'crypto';
import { promisify } from 'util';

const scrypt = promisify(scryptCallback);

@Injectable()
export class AdminService {
  constructor(
    private prisma: PrismaService,
    private pagination: PaginationHelper,
    private apiKeyVault: ApiKeyVaultService,
  ) {}

  private presentUser(user: any) {
    return {
      id: user.id,
      phone: user.phone,
      username: user.username,
      nickname: user.nickname,
      role: user.role,
      businessDomain: user.businessDomain || 'fashion',
      status: user.status,
      pointsBalance: user.pointsBalance,
      frozenPoints: user.frozenPoints,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      providerKeys: (user.providerCredentials || []).map((item: any) => ({
        provider: item.provider,
        apiKeyPreview: item.apiKeyPreview,
        configured: true,
        updatedAt: item.updatedAt,
      })),
    };
  }

  private async hashPassword(password: string) {
    const salt = randomBytes(16).toString('base64url');
    const derived = await scrypt(password, salt, 64) as Buffer;
    return `scrypt:${salt}:${derived.toString('base64url')}`;
  }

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
          action: { in: ['task_freeze', 'task_refund'] },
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
      pointsConsumed: Math.max(0, -(pointsConsumedResult._sum.amount || 0)),
    };
  }

  async getUsers(page: number, pageSize: number, search?: string) {
    const p = this.pagination.normalize({ page, pageSize });
    const where: any = {};
    if (search) {
      where.OR = [
        { username: { contains: search } },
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
        include: {
          providerCredentials: {
            select: { provider: true, apiKeyPreview: true, updatedAt: true },
          },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return this.pagination.result(items.map((item) => this.presentUser(item)), total, p);
  }

  async updateUser(userId: number, data: {
    nickname?: string;
    status?: string;
    role?: string;
    businessDomain?: string;
    password?: string;
  }, actorUserId?: number) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    if (actorUserId === userId) {
      if (data.status === 'disabled') {
        throw new BadRequestException('不能禁用当前登录的管理员账号');
      }
      if (data.role === 'user') {
        throw new BadRequestException('不能取消当前登录账号的管理员权限');
      }
    }

    const updateData: any = {};
    if (data.nickname !== undefined) updateData.nickname = data.nickname.trim() || null;
    if (data.status !== undefined) {
      if (!['active', 'disabled'].includes(data.status)) throw new BadRequestException('Invalid status');
      updateData.status = data.status;
    }
    if (data.role !== undefined) {
      if (!['user', 'admin'].includes(data.role)) throw new BadRequestException('Invalid role');
      updateData.role = data.role;
    }
    if (data.businessDomain !== undefined) {
      if (!['fashion', 'jewelry'].includes(data.businessDomain)) throw new BadRequestException('Invalid businessDomain');
      updateData.businessDomain = data.businessDomain;
    }
    if (data.password !== undefined && data.password.trim()) {
      if (data.password.length < 6 || data.password.length > 64) {
        throw new BadRequestException('密码需为 6-64 位');
      }
      updateData.passwordHash = await this.hashPassword(data.password);
      updateData.username = user.username || user.phone || `user_${user.id}`;
    }
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: updateData,
      include: {
        providerCredentials: {
          select: { provider: true, apiKeyPreview: true, updatedAt: true },
        },
      },
    });
    return this.presentUser(updated);
  }

  async setUserProviderKey(userId: number, provider: string, apiKey: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) throw new NotFoundException('User not found');
    try {
      return await this.apiKeyVault.upsertUserApiKey(userId, provider, apiKey);
    } catch (error: any) {
      throw new BadRequestException(error?.message || '保存 API Key 失败');
    }
  }

  async deleteUserProviderKey(userId: number, provider: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
    if (!user) throw new NotFoundException('User not found');
    return this.apiKeyVault.deleteUserApiKey(userId, provider);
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
    return models.map((model) => {
      const keyInfo = this.getProviderKeyInfo(model.provider, model.type);
      return {
        ...model,
        keyConfigured: keyInfo.configured,
        keySource: keyInfo.source,
      };
    });
  }

  private getProviderKeyInfo(provider: string, type?: string) {
    const normalized = provider.trim().toLowerCase();
    const scopedKey = type === 'vision'
      ? 'VISION_API_KEY'
      : type === 'image_generation'
        ? 'IMAGE_API_KEY'
        : '';
    const scopedProviderKey = type === 'vision'
      ? 'VISION_PROVIDER'
      : type === 'image_generation'
        ? 'IMAGE_PROVIDER'
        : '';
    const scopedProvider = scopedProviderKey ? process.env[scopedProviderKey]?.trim().toLowerCase() : '';

    if (scopedKey && process.env[scopedKey] && (scopedProvider === normalized || normalized === 'custom')) {
      return { configured: true, source: scopedKey };
    }
    if (normalized === 'apiyi') return { configured: Boolean(process.env.APIYI_API_KEY), source: 'APIYI_API_KEY' };
    if (normalized === 'toapis') return { configured: Boolean(process.env.TOAPIS_API_KEY), source: 'TOAPIS_API_KEY' };
    if (normalized === 'custom') return { configured: Boolean(process.env.CUSTOM_API_KEY), source: 'CUSTOM_API_KEY' };
    return { configured: false, source: '未识别提供商' };
  }

  async updateModel(id: number, data: { isEnabled?: boolean; costPerCall?: number }) {
    const model = await this.prisma.modelConfig.findUnique({ where: { id } });
    if (!model) {
      throw new NotFoundException('Model not found');
    }
    if (data.isEnabled === false && model.isEnabled) {
      const otherEnabled = await this.prisma.modelConfig.count({
        where: {
          type: model.type,
          isEnabled: true,
          id: { not: id },
        },
      });
      if (otherEnabled === 0) {
        throw new BadRequestException('至少需要保留一个启用模型，否则该能力会不可用');
      }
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

    [
      { key: 's', label: 'S' },
      { key: 'm', label: 'M' },
      { key: 'l', label: 'L' },
      { key: 'xl', label: 'XL' },
      { key: '80', label: '80' },
      { key: '90', label: '90' },
      { key: '100', label: '100' },
    ].forEach((option, index) => {
      seeds.push({ type: 'sample_size_preset', ...option, sortOrder: index });
    });

    [
      { key: 's_xl', label: 'S-XL' },
      { key: 'xs_xl', label: 'XS-XL' },
      { key: 'xl_5xl', label: 'XL-5XL' },
      { key: '80_120', label: '80-120' },
      { key: '90_120', label: '90-120' },
    ].forEach((option, index) => {
      seeds.push({ type: 'sample_size_range_preset', ...option, sortOrder: index });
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

    const pushTryOnOptions = pushSeriesOptions;
    pushTryOnOptions('try_on_gender', [
      { key: 'female', label: '女模特', prompt: 'female model; feminine body proportions when appropriate for the garment' },
      { key: 'male', label: '男模特', prompt: 'male model; masculine body proportions when appropriate for the garment' },
      { key: 'kid_girl', label: '女童模特', prompt: 'child girl model; age-appropriate proportions and styling' },
      { key: 'kid_boy', label: '男童模特', prompt: 'child boy model; age-appropriate proportions and styling' },
      { key: 'auto', label: 'AI判断', prompt: 'choose the most commercially suitable model gender based on garment category, audience, and style' },
    ]);
    pushTryOnOptions('try_on_country', [
      { key: 'china', label: '中国', prompt: 'Chinese model with realistic local commercial styling' },
      { key: 'korea', label: '韩国', prompt: 'Korean style model with natural contemporary styling' },
      { key: 'japan', label: '日本', prompt: 'Japanese style model with clean natural styling' },
      { key: 'europe', label: '欧美', prompt: 'European or American model with realistic commercial styling' },
      { key: 'southeast_asia', label: '东南亚', prompt: 'Southeast Asian model with warm natural realism' },
      { key: 'auto', label: 'AI判断', prompt: 'choose a model nationality/region that best matches the garment and selling scene' },
    ]);
    pushTryOnOptions('try_on_age', [
      { key: '18_22', label: '18-22岁', prompt: '18 to 22 years old' },
      { key: '23_28', label: '23-28岁', prompt: '23 to 28 years old' },
      { key: '29_35', label: '29-35岁', prompt: '29 to 35 years old' },
      { key: '36_45', label: '36-45岁', prompt: '36 to 45 years old' },
      { key: 'kids', label: '儿童', prompt: 'child model, age appropriate and safe commercial styling' },
      { key: 'auto', label: 'AI判断', prompt: 'choose an age range suitable for the garment audience' },
    ]);
    pushTryOnOptions('try_on_height', [
      { key: 'petite', label: '小个子', prompt: 'petite model proportions' },
      { key: 'standard', label: '标准身高', prompt: 'standard commercial model height and proportions' },
      { key: 'tall', label: '高挑', prompt: 'tall model proportions' },
      { key: 'plus', label: '大码友好', prompt: 'plus-size friendly realistic body proportions' },
      { key: 'auto', label: 'AI判断', prompt: 'choose suitable height and proportions based on category and selling point' },
    ]);
    pushTryOnOptions('try_on_hairstyle', [
      { key: 'black_long_straight', label: '黑长直', prompt: 'natural native black long straight hair with slight flyaways' },
      { key: 'shoulder_wavy', label: '锁骨微卷', prompt: 'shoulder-length slightly wavy hair, natural volume' },
      { key: 'short_clean', label: '清爽短发', prompt: 'clean short hair, natural hairline and flyaways' },
      { key: 'ponytail', label: '马尾', prompt: 'simple ponytail with loose baby hair around hairline' },
      { key: 'auto', label: 'AI判断', prompt: 'choose hairstyle that best matches garment style and audience' },
    ]);
    pushTryOnOptions('try_on_skin_tone', [
      { key: 'cool_fair', label: '冷白皮', prompt: 'cool fair skin with natural texture, visible pores, not plastic smooth' },
      { key: 'natural_fair', label: '自然白', prompt: 'natural fair skin with subtle skin texture' },
      { key: 'warm', label: '暖肤色', prompt: 'warm skin tone with realistic texture' },
      { key: 'wheat', label: '小麦色', prompt: 'healthy wheat skin tone with realistic natural light' },
      { key: 'deep', label: '深肤色', prompt: 'deep skin tone with realistic texture and natural highlights' },
      { key: 'auto', label: 'AI判断', prompt: 'choose skin tone suitable for the model and scene' },
    ]);
    pushTryOnOptions('try_on_body_type', [
      { key: 'slim', label: '纤细匀称', prompt: 'slim and balanced body, realistic natural proportions' },
      { key: 'standard', label: '标准匀称', prompt: 'standard balanced body proportions' },
      { key: 'curvy', label: '微曲线', prompt: 'slightly curvy realistic body proportions' },
      { key: 'athletic', label: '运动感', prompt: 'athletic body proportions, not exaggerated' },
      { key: 'plus', label: '大码', prompt: 'plus-size realistic body proportions, flattering commercial pose' },
      { key: 'auto', label: 'AI判断', prompt: 'choose body type suitable for the garment category and audience' },
    ]);
    pushTryOnOptions('try_on_face_shape', [
      { key: 'oval', label: '鹅蛋脸', prompt: 'oval face, soft facial features' },
      { key: 'round', label: '圆脸', prompt: 'round face, friendly natural expression' },
      { key: 'square', label: '方圆脸', prompt: 'soft square face, natural balanced features' },
      { key: 'sharp', label: '清冷骨相', prompt: 'defined facial structure with relaxed natural expression' },
      { key: 'auto', label: 'AI判断', prompt: 'choose face shape suitable for model style and garment mood' },
    ]);
    pushTryOnOptions('try_on_model_style', [
      { key: 'casual', label: '简约休闲', prompt: 'simple casual commercial styling, relaxed and approachable' },
      { key: 'korean', label: '韩系自然', prompt: 'Korean-inspired natural model mood, clean and gentle' },
      { key: 'commute', label: '通勤气质', prompt: 'commuting elegant model mood, refined but not stiff' },
      { key: 'street', label: '潮流街头', prompt: 'streetwear model mood, confident and natural' },
      { key: 'premium', label: '高级棚拍', prompt: 'premium studio model mood, realistic light and texture' },
      { key: 'auto', label: 'AI判断', prompt: 'choose model style based on garment analysis and sales scene' },
    ]);
    pushTryOnOptions('try_on_scene', [
      { key: 'white_studio', label: '电商白底', prompt: 'clean ecommerce white or light gray studio background' },
      { key: 'indoor_natural', label: '干净室内', prompt: 'clean indoor background with soft natural light' },
      { key: 'street', label: '街拍', prompt: 'realistic street snapshot scene with natural light' },
      { key: 'commute', label: '通勤场景', prompt: 'modern commuting scene, simple office or city background' },
      { key: 'vacation', label: '度假场景', prompt: 'relaxed vacation scene, bright natural atmosphere' },
      { key: 'kids_lifestyle', label: '童装生活', prompt: 'safe child lifestyle scene, age-appropriate and natural' },
      { key: 'auto', label: 'AI判断', prompt: 'choose the most commercially useful scene for this garment' },
    ]);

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

    pushSeriesOptions('add_element_selling_direction', [
      { key: 'slim_tall', label: '显瘦显高', prompt: 'Commercial selling direction: make the garment look slimmer and taller through local visual details, vertical lines, waist emphasis, or proportion-friendly detail. Do not drastically change the original silhouette.' },
      { key: 'cover_body', label: '遮肉宽松', prompt: 'Commercial selling direction: improve body tolerance and easy-wear appeal with details that make the garment look comfortable, forgiving, and suitable for more body types.' },
      { key: 'premium', label: '高级质感', prompt: 'Commercial selling direction: increase perceived value through restrained, refined details, better trims, subtle material contrast, or delicate craftsmanship. Avoid cheap-looking decoration.' },
      { key: 'livestream', label: '直播吸睛', prompt: 'Commercial selling direction: add a camera-visible selling point that a live-stream host can explain in 10 seconds, but keep it manufacturable and not noisy.' },
      { key: 'young', label: '年轻潮流', prompt: 'Commercial selling direction: make it feel younger and more trend-aware through current but manufacturable details, without making it childish.' },
      { key: 'commute', label: '通勤百搭', prompt: 'Commercial selling direction: add a clean, practical, daily-wear detail suitable for commuting and easy outfit matching.' },
      { key: 'sweet', label: '甜美减龄', prompt: 'Commercial selling direction: add a sweet, youthful, age-reducing detail while keeping the garment wearable and not overly childish.' },
      { key: 'differentiated', label: '差异记忆点', prompt: 'Commercial selling direction: add one memorable differentiated selling point that buyers can recognize quickly, while preserving the original product DNA.' },
      { key: 'volume', label: '性价比走量', prompt: 'Commercial selling direction: add a simple high-value-looking detail with low production risk, suitable for quick sampling and volume sales.' },
      { key: 'functional', label: '户外机能', prompt: 'Commercial selling direction: add practical outdoor or utility-inspired details such as webbing, pockets, drawcords, tabs, or functional-looking trims where appropriate.' },
    ]);

    pushSeriesOptions('add_element_position', [
      { key: 'auto', label: 'AI判断最佳位置', prompt: 'Preferred placement: let AI choose the most commercially useful and structurally suitable position based on the garment category, audience, material, and existing details.' },
      { key: 'neck_hood', label: '领口/帽子', prompt: 'Preferred placement: collar, neckline, hood, or neck-related area when applicable. For non-applicable categories, choose the closest equivalent upper focal area.' },
      { key: 'shoulder', label: '肩部', prompt: 'Preferred placement: shoulder or shoulder seam area, using details that follow the garment structure.' },
      { key: 'chest_front', label: '胸前/正面', prompt: 'Preferred placement: front chest or main front visual area, balanced with the garment proportion.' },
      { key: 'sleeve_cuff', label: '袖子/袖口', prompt: 'Preferred placement: sleeves or cuffs when the category has sleeves; otherwise choose a suitable side detail area.' },
      { key: 'waist', label: '腰部/腰头', prompt: 'Preferred placement: waistline, waistband, belt area, or waist-related structure where applicable.' },
      { key: 'placket_zipper', label: '门襟/拉链位', prompt: 'Preferred placement: placket, zipper, closure, opening, or center-front construction area where applicable.' },
      { key: 'pocket', label: '口袋附近', prompt: 'Preferred placement: pocket, pocket opening, pocket flap, or nearby panel area.' },
      { key: 'hem', label: '下摆/裙摆', prompt: 'Preferred placement: hem, skirt hem, garment bottom edge, or lower body edge where applicable.' },
      { key: 'back', label: '背部', prompt: 'Preferred placement: back body area, back yoke, back waist, or rear focal area, keeping the front/back logic manufacturable.' },
      { key: 'pants_leg', label: '裤腿/侧缝', prompt: 'Preferred placement: trouser leg, side seam, outseam, inseam-adjacent visible area, or lower side panel.' },
      { key: 'shoe_bag_hat', label: '鞋面/包身/帽檐', prompt: 'Preferred placement: for shoes, bags, hats, or accessories, use the main visible product surface such as vamp, bag body, strap, brim, or front panel.' },
    ]);

    pushSeriesOptions('add_element_detail_type', [
      { key: 'panel', label: '拼接', prompt: 'Detail type: manufacturable paneling or seam-based contrast that follows the garment construction.' },
      { key: 'contrast_color', label: '撞色', prompt: 'Detail type: controlled color blocking or contrast trim that improves visual value without changing the main garment color logic too much.' },
      { key: 'webbing', label: '织带', prompt: 'Detail type: webbing, tape, tabs, or strap-like trim, placed naturally along seams, edges, or functional positions.' },
      { key: 'drawstring', label: '抽绳', prompt: 'Detail type: drawcord or adjustable cord detail with realistic eyelets, cord ends, and garment tension.' },
      { key: 'pocket', label: '口袋', prompt: 'Detail type: pocket, pocket flap, welt pocket, cargo pocket, or decorative pocket detail suitable for the category.' },
      { key: 'zipper', label: '拉链', prompt: 'Detail type: zipper, zip puller, zipper tape, or small closure detail with realistic scale and placement.' },
      { key: 'button_hardware', label: '纽扣/五金', prompt: 'Detail type: buttons, snaps, buckles, rivets, eyelets, metal tabs, or small hardware that looks production-ready.' },
      { key: 'embroidery', label: '刺绣', prompt: 'Detail type: embroidery or stitched motif, integrated with fabric texture and not pasted flat.' },
      { key: 'print', label: '印花', prompt: 'Detail type: print, graphic, logo, motif, or localized pattern that follows fabric folds and scale.' },
      { key: 'patch', label: '贴布/章标', prompt: 'Detail type: patch, badge, fabric label, rubber patch, leather label, or appliqué with realistic edge treatment.' },
      { key: 'lace_mesh', label: '蕾丝/网纱', prompt: 'Detail type: lace, mesh, sheer overlay, or delicate trim only where compatible with the original material and category.' },
      { key: 'stitching', label: '明线/压线', prompt: 'Detail type: topstitching, quilting line, piping, binding, or visible seam detail that improves craftsmanship value.' },
      { key: 'slit_cutout', label: '开衩/镂空', prompt: 'Detail type: controlled slit, opening, cutout, or vent detail with realistic construction and appropriate exposure.' },
      { key: 'detachable', label: '可拆卸设计', prompt: 'Detail type: detachable or adjustable component such as removable strap, collar, hood, sleeve tab, or ornament when manufacturable.' },
    ]);

    pushSeriesOptions('add_element_cost_level', [
      { key: 'fast_low_cost', label: '低成本快反', prompt: 'Cost/craft level: low-cost quick sampling. Prefer small-area, low-risk details such as trim, print, buttons, contrast edges, simple labels, or topstitching. Avoid complex construction.' },
      { key: 'normal', label: '正常加卖点', prompt: 'Cost/craft level: normal manufacturable selling-point upgrade. Allow moderate details such as pockets, drawcords, webbing, embroidery, small paneling, or localized craft.' },
      { key: 'strong_visual', label: '强视觉款', prompt: 'Cost/craft level: stronger visual hook is allowed, but still must be feasible for factory sampling. Keep the base silhouette and material logic stable.' },
      { key: 'premium', label: '高级质感款', prompt: 'Cost/craft level: focus on premium-looking details, refined trims, subtle material contrast, and craftsmanship. Avoid loud decoration and cheap effects.' },
    ]);

    pushSeriesOptions('pattern_fusion_mode', [
      { key: 'auto', label: 'AI智能融合', prompt: 'Pattern fusion mode: let AI choose the most manufacturable and commercially suitable way to integrate the motif based on category, audience, fabric, seams, folds, and existing garment structure.' },
      { key: 'allover', label: '满身印花', prompt: 'Pattern fusion mode: all-over print or repeated pattern. Make the motif follow garment panels, folds, seams, perspective, and fabric drape. Avoid flat wallpaper or sticker effects.' },
      { key: 'front_small', label: '胸前小图', prompt: 'Pattern fusion mode: small localized front chest graphic, logo, embroidery, badge, or label. Keep scale commercially wearable and integrated with fabric texture.' },
      { key: 'front_main', label: '正面主视觉', prompt: 'Pattern fusion mode: larger front graphic or motif as the main selling point. Keep it production-ready and naturally distorted by folds and fabric tension.' },
      { key: 'back_main', label: '后背大图', prompt: 'Pattern fusion mode: large back graphic or motif, suitable for T-shirts, hoodies, jackets, shirts, or outerwear when structurally appropriate.' },
      { key: 'sleeve', label: '袖子图案', prompt: 'Pattern fusion mode: sleeve or cuff motif. If there is no sleeve, adapt to the closest side/edge area of the garment or accessory.' },
      { key: 'hem_edge', label: '下摆/边缘图案', prompt: 'Pattern fusion mode: hem, skirt hem, trouser cuff, edge, or border motif. Follow the garment edge, drape, pleats, and construction line.' },
      { key: 'localized_embroidery', label: '局部刺绣', prompt: 'Pattern fusion mode: localized embroidery with realistic thread texture, stitch density, and fabric tension. Do not look printed or pasted.' },
      { key: 'patch_badge', label: '贴布章标', prompt: 'Pattern fusion mode: patch, badge, fabric label, leather/rubber label, or appliqué with realistic edge treatment, slight thickness, stitching, and shadow.' },
      { key: 'label_hardware', label: '领标/吊牌/五金', prompt: 'Pattern fusion mode: label, neck label, hang tag, small hardware, zipper pull, rivet, buckle, or branded trim where structurally appropriate.' },
    ]);

    pushSeriesOptions('pattern_intensity', [
      { key: 'subtle', label: '轻微点缀', prompt: 'Pattern visibility: subtle accent. Keep the motif small or restrained, suitable for broad buyers and low production risk.' },
      { key: 'clear', label: '明显卖点', prompt: 'Pattern visibility: clear selling point. The motif should be visible and easy to explain, but still wearable and manufacturable.' },
      { key: 'bold', label: '爆款夸张', prompt: 'Pattern visibility: bold live-stream visual hook. Stronger scale or contrast is allowed, but keep it realistic and production-ready.' },
      { key: 'natural', label: '自然融合', prompt: 'Pattern visibility: naturally fused with the fabric. Preserve folds, seams, fabric texture, transparency, thickness, and drape.' },
      { key: 'clear_original', label: '图案清晰', prompt: 'Pattern visibility: preserve the motif identity and readability clearly while still adapting to folds, perspective, and material texture.' },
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
