import { Injectable, CanActivate, ExecutionContext, ForbiddenException, SetMetadata, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

/**
 * B6 修复：去掉 id=1 后门。
 * 管理员必须显式配置在 ADMIN_PHONES 环境变量中（逗号分隔）。
 * 若环境变量未配置，直接拒绝所有管理请求，避免隐式授权。
 */
@Injectable()
export class AdminRolesGuard implements CanActivate {
  private readonly logger = new Logger(AdminRolesGuard.name);

  constructor(private prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.currentUser;

    if (!user) {
      throw new ForbiddenException('需要登录');
    }

    const adminPhones = (process.env.ADMIN_PHONES || '')
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);

    if (adminPhones.length === 0) {
      this.logger.warn('ADMIN_PHONES 未配置，拒绝所有管理请求。请在 .env 中配置管理员手机号。');
      throw new ForbiddenException('管理员账号未配置');
    }

    if (!adminPhones.includes(user.phone)) {
      throw new ForbiddenException('需要管理员权限');
    }

    return true;
  }
}
