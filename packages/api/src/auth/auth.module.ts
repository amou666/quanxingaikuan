import { Module, Logger } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

/**
 * 启动时校验 JWT_SECRET：未配置且非 dev 环境时直接抛错。
 * 避免任何部署环境使用硬编码的 fallback secret。
 */
function resolveJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (secret && secret.trim().length >= 16) {
    return secret;
  }
  const isDev = process.env.NODE_ENV !== 'production';
  if (isDev) {
    Logger.warn(
      '[AuthModule] JWT_SECRET 未配置或长度不足 16 位，已自动生成 dev 用密钥（重启后失效）。生产环境请设置强密钥。',
      'AuthModule',
    );
    // 进程级稳定但重启后失效的 dev 密钥
    return `dev-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
  throw new Error(
    'FATAL: JWT_SECRET 未配置或太短。生产环境必须在环境变量中提供长度 >= 16 的强密钥。',
  );
}

@Module({
  imports: [
    JwtModule.registerAsync({
      global: true,
      useFactory: () => ({
        secret: resolveJwtSecret(),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        signOptions: { expiresIn: (process.env.JWT_EXPIRES_IN || '7d') as any },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}
