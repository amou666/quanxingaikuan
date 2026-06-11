import { ThrottlerModuleOptions, ThrottlerGuard } from '@nestjs/throttler';
import { Module, Global } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';

/**
 * 全局限流策略。
 * - 短窗口：每秒 5 次（防脚本暴力）
 * - 中窗口：每 10 秒 20 次
 * - 长窗口：每分钟 60 次
 *
 * 通过 @Throttle({ default: { limit, ttl } }) 在具体路由上覆盖。
 */
export const throttlerOptions: ThrottlerModuleOptions = [
  { name: 'short', ttl: 1000, limit: 5 },
  { name: 'medium', ttl: 10_000, limit: 20 },
  { name: 'long', ttl: 60_000, limit: 60 },
];

@Global()
@Module({
  imports: [
    // 动态可从 ThrottlerModule.forRoot 引入到 AppModule
  ],
})
export class ThrottlerConfigModule {}

export { ThrottlerGuard };

/**
 * 默认将 ThrottlerGuard 绑定到所有路由，可在路由上用 @SkipThrottle() 跳过。
 */
export const throttlerProviders = [{ provide: APP_GUARD, useClass: ThrottlerGuard }];
