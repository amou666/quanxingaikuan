import { Injectable, BadRequestException, ForbiddenException, Logger, OnModuleInit } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'crypto';
import { promisify } from 'util';

const scrypt = promisify(scryptCallback);

interface JwtPayload {
  sub: number;
  account: string;
  iat?: number;
  exp?: number;
}

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);
  private devCode: string | null = null;
  private devCodeEnabled = false;

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  /**
   * 启动时确定 dev 验证码策略：
   * - NODE_ENV=production 且未设置 DEV_VERIFY_CODE => 完全禁用 dev 验证码
   * - 设置了 DEV_VERIFY_CODE (任意环境) => 接受该值
   * - dev 环境未设置 => 使用 '000000' 但打 warning
   */
  onModuleInit() {
    const envCode = process.env.DEV_VERIFY_CODE;
    const isProd = process.env.NODE_ENV === 'production';
    const allowDevCodeInProd = process.env.ALLOW_DEV_VERIFY_CODE_IN_PRODUCTION === 'true';

    if (isProd && envCode && envCode.trim() && !allowDevCodeInProd) {
      this.devCodeEnabled = false;
      this.logger.error(
        '[Auth] 生产环境检测到 DEV_VERIFY_CODE，但未开启 ALLOW_DEV_VERIFY_CODE_IN_PRODUCTION。' +
        '为避免固定验证码风险，当前登录请求会被拒绝。',
      );
      return;
    }

    if (envCode && envCode.trim()) {
      this.devCode = envCode.trim();
      this.devCodeEnabled = true;
      this.logger.log(`[Auth] 已配置 DEV_VERIFY_CODE (env: ${isProd ? 'production' : 'dev'})`);
      return;
    }
    if (isProd) {
      this.devCodeEnabled = false;
      this.logger.error(
        '[Auth] 严重：生产环境未配置 DEV_VERIFY_CODE，且未集成真实短信网关。' +
        '当前所有登录请求都会被拒绝。',
      );
      return;
    }
    this.devCode = '000000';
    this.devCodeEnabled = true;
    this.logger.warn(
      '[Auth] Dev 环境：使用默认验证码 000000。请尽快集成短信网关或显式配置 DEV_VERIFY_CODE。',
    );
  }

  /**
   * 校验验证码。在生产环境且未配置时直接抛错。
   */
  private assertCode(code: string) {
    if (!this.devCodeEnabled) {
      throw new BadRequestException('短信网关未配置，登录功能不可用');
    }
    if (code !== this.devCode) {
      throw new BadRequestException('Invalid verification code');
    }
  }

  private normalizeAccount(account: string) {
    return account.trim().toLowerCase();
  }

  private isPhone(value: string) {
    return /^1[3-9]\d{9}$/.test(value);
  }

  private async hashPassword(password: string) {
    const salt = randomBytes(16).toString('base64url');
    const derived = await scrypt(password, salt, 64) as Buffer;
    return `scrypt:${salt}:${derived.toString('base64url')}`;
  }

  private async verifyPassword(password: string, passwordHash?: string | null) {
    if (!passwordHash) return false;
    const [method, salt, expectedRaw] = passwordHash.split(':');
    if (method !== 'scrypt' || !salt || !expectedRaw) return false;
    const expected = Buffer.from(expectedRaw, 'base64url');
    const actual = await scrypt(password, salt, expected.length) as Buffer;
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }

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
    };
  }

  private async signUser(user: any) {
    const account = user.username || user.phone || String(user.id);
    const token = await this.jwtService.signAsync({ sub: user.id, account } as JwtPayload);
    return { user: this.presentUser(user), token };
  }

  async loginWithPassword(account: string, password: string) {
    const normalized = this.normalizeAccount(account);
    if (!normalized || !password) {
      throw new BadRequestException('请输入账号和密码');
    }
    if (normalized.length > 64 || password.length > 64) {
      throw new BadRequestException('账号或密码不正确');
    }

    let user = await this.prisma.user.findFirst({
      where: {
        OR: [
          { username: normalized },
          { phone: account.trim() },
        ],
      },
    });
    if (!user) {
      throw new BadRequestException('账号或密码不正确');
    }
    if (user.status !== 'active') {
      throw new ForbiddenException('账号已被禁用，请联系管理员');
    }

    const ok = await this.verifyPassword(password, user.passwordHash);
    if (!ok) {
      throw new BadRequestException('账号或密码不正确');
    }

    return this.signUser(user);
  }

  async register(account: string, password: string, nickname?: string, businessDomain = 'fashion') {
    const normalized = this.normalizeAccount(account);
    if (!/^[a-z0-9_@.\-]{4,32}$/.test(normalized)) {
      throw new BadRequestException('账号需为 4-32 位，可使用字母、数字、下划线、手机号或邮箱');
    }
    if (!password || password.length < 6 || password.length > 64) {
      throw new BadRequestException('密码需为 6-64 位');
    }
    if (!['fashion', 'jewelry'].includes(businessDomain)) {
      throw new BadRequestException('业务类型不正确');
    }

    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [
          { username: normalized },
          ...(this.isPhone(normalized) ? [{ phone: normalized }] : []),
        ],
      },
      select: { id: true },
    });
    if (existing) {
      throw new BadRequestException('账号已存在');
    }

    const newPoints = parseInt(process.env.NEW_USER_POINTS || '30', 10);
    const user = await this.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          username: normalized,
          phone: this.isPhone(normalized) ? normalized : null,
          passwordHash: await this.hashPassword(password),
          businessDomain,
          nickname: nickname?.trim() || `User_${normalized.slice(-4)}`,
          pointsBalance: newPoints,
        },
      });

      await tx.pointsTransaction.create({
        data: {
          userId: created.id,
          action: 'register_gift',
          amount: newPoints,
          balanceAfter: newPoints,
          description: `新用户注册赠送 ${newPoints} 积分`,
        },
      });
      return created;
    });

    return this.signUser(user);
  }

  async login(phone: string, code: string) {
    if (!phone || !/^1[3-9]\d{9}$/.test(phone)) {
      throw new BadRequestException('手机号格式不正确');
    }
    this.assertCode(code);

    let user = await this.prisma.user.findUnique({ where: { phone } });

    if (!user) {
      const newPoints = parseInt(process.env.NEW_USER_POINTS || '30', 10);
      user = await this.prisma.user.create({
        data: {
          phone,
          username: phone,
          nickname: `User_${phone.slice(-4)}`,
          pointsBalance: newPoints,
        },
      });

      await this.prisma.pointsTransaction.create({
        data: {
          userId: user.id,
          action: 'register_gift',
          amount: newPoints,
          balanceAfter: newPoints,
          description: `新用户注册赠送 ${newPoints} 积分`,
        },
      });
    }
    if (user.status !== 'active') {
      throw new ForbiddenException('账号已被禁用，请联系管理员');
    }

    if (!user.username) {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: {
          username: phone,
        },
      });
    }

    return this.signUser(user);
  }
}
