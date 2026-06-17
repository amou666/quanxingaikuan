import { Controller, Get, Injectable, Optional, ServiceUnavailableException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { PrismaService } from '../prisma/prisma.service';
import { promises as fs } from 'fs';
import { UPLOAD_ROOT } from './upload-path';
import path from 'path';
import { TaskQueueService } from '../generation/task-queue.service';

@Injectable()
export class HealthService {
  constructor(
    private prisma: PrismaService,
    @Optional() private taskQueue?: TaskQueueService,
  ) {}

  async check() {
    const checks: Record<string, string> = {};
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      checks.db = 'ok';
    } catch (e: any) {
      checks.db = `error: ${e.message}`;
    }
    try {
      await fs.mkdir(UPLOAD_ROOT, { recursive: true });
      const probePath = path.join(UPLOAD_ROOT, `.health-${process.pid}-${Date.now()}`);
      await fs.writeFile(probePath, 'ok');
      await fs.unlink(probePath);
      checks.disk = 'ok';
    } catch (e: any) {
      checks.disk = `error: ${e.message}`;
    }
    return checks;
  }

  queueStats() {
    return this.taskQueue?.getStats() || { mode: 'unknown' };
  }
}

@Controller('health')
@SkipThrottle()
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  async get() {
    return this.ready();
  }

  @Get('live')
  live() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: Math.round(process.uptime()),
    };
  }

  @Get('ready')
  async ready() {
    const checks = await this.health.check();
    const allOk = Object.values(checks).every((v) => v === 'ok');
    const payload = {
      status: allOk ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      uptime: Math.round(process.uptime()),
      checks,
      queue: this.health.queueStats(),
    };
    if (!allOk) {
      throw new ServiceUnavailableException(payload);
    }
    return payload;
  }
}
