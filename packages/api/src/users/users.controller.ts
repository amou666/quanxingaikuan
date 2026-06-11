import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../common/types/auth-user';
import { Throttle } from '@nestjs/throttler';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get('me')
  getMe(@CurrentUser() user: AuthenticatedUser) {
    return user;
  }

  /**
   * B2 修复：移除路径参数 :id，改为固定的 /me/points 路径。
   * 用户只能查看自己的积分流水。
   */
  @Get('me/points')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  getMyPointsLog(
    @CurrentUser() user: AuthenticatedUser,
    @Query('page') page: number = 1,
    @Query('pageSize') pageSize: number = 20,
  ) {
    return this.usersService.getPointsLog(user.id, page, pageSize);
  }
}
