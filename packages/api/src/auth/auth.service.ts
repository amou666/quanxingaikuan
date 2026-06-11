import { Injectable, BadRequestException, Logger, OnModuleInit } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';

interface JwtPayload {
  sub: number;
  phone: string;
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

    const token = await this.jwtService.signAsync({ sub: user.id, phone: user.phone } as JwtPayload);

    return {
      user: {
        id: user.id,
        phone: user.phone,
        nickname: user.nickname,
        status: user.status,
        pointsBalance: user.pointsBalance,
        frozenPoints: user.frozenPoints,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
      token,
    };
  }
}
