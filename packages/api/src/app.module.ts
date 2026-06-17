import { Module } from '@nestjs/common';
import { ServeStaticModule } from '@nestjs/serve-static';
import { ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { ImagesModule } from './images/images.module';
import { GenerationModule } from './generation/generation.module';
import { AdminModule } from './admin/admin.module';
import { StyleProjectsModule } from './style-projects/style-projects.module';
import { SelectionBoardModule } from './selection-board/selection-board.module';
import { CommonModule } from './common/common.module';
import { HealthController, HealthService } from './common/health.controller';
import { throttlerOptions, throttlerProviders } from './common/throttler.config';
import { UPLOAD_ROOT } from './common/upload-path';

@Module({
  imports: [
    ServeStaticModule.forRoot({
      rootPath: UPLOAD_ROOT,
      serveRoot: '/uploads',
      serveStaticOptions: {
        setHeaders: (res) => {
          res.setHeader('X-Content-Type-Options', 'nosniff');
          res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        },
      },
    }),
    ThrottlerModule.forRoot(throttlerOptions),
    CommonModule,
    PrismaModule,
    AuthModule,
    UsersModule,
    ImagesModule,
    GenerationModule,
    AdminModule,
    StyleProjectsModule,
    SelectionBoardModule,
  ],
  controllers: [HealthController],
  providers: [HealthService, ...throttlerProviders],
})
export class AppModule {}
