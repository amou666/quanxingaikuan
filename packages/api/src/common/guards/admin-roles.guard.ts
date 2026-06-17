import { Injectable, CanActivate, ExecutionContext, ForbiddenException, SetMetadata, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);

/**
 * B6 修复：去掉 id=1 后门。
 * 管理员可以通过用户 role=admin，或 ADMIN_PHONES / ADMIN_USERNAMES 环境变量授予。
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

    if (user.role === 'admin') {
      return true;
    }

    const adminPhones = (process.env.ADMIN_PHONES || '')
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);
    const adminUsernames = (process.env.ADMIN_USERNAMES || '')
      .split(',')
      .map((p) => p.trim().toLowerCase())
      .filter(Boolean);

    if (adminPhones.length === 0 && adminUsernames.length === 0) {
      this.logger.warn('未配置管理员账号，且当前用户 role 不是 admin。');
      throw new ForbiddenException('管理员账号未配置');
    }

    const phoneAllowed = user.phone ? adminPhones.includes(user.phone) : false;
    const usernameAllowed = user.username ? adminUsernames.includes(user.username.toLowerCase()) : false;
    if (!phoneAllowed && !usernameAllowed) {
      throw new ForbiddenException('需要管理员权限');
    }

    return true;
  }
}
