import { Body, Controller, Delete, Get, Param, Put, Query, UseGuards } from '@nestjs/common';
import { IsString, MinLength } from 'class-validator';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../common/types/auth-user';
import { Throttle } from '@nestjs/throttler';

class SetProviderKeyDto {
  @IsString()
  @MinLength(8)
  apiKey!: string;
}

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

  @Get('me/provider-keys')
  getProviderKeys(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.getProviderKeys(user.id);
  }

  @Put('me/provider-keys/:provider')
  setProviderKey(
    @CurrentUser() user: AuthenticatedUser,
    @Param('provider') provider: string,
    @Body() dto: SetProviderKeyDto,
  ) {
    return this.usersService.setProviderKey(user.id, provider, dto.apiKey);
  }

  @Delete('me/provider-keys/:provider')
  deleteProviderKey(@CurrentUser() user: AuthenticatedUser, @Param('provider') provider: string) {
    return this.usersService.deleteProviderKey(user.id, provider);
  }
}
