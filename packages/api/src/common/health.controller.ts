import { Controller, Get, Injectable } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { PrismaService } from '../prisma/prisma.service';
import { promises as fs } from 'fs';
import { UPLOAD_ROOT } from './upload-path';

@Injectable()
export class HealthService {
  constructor(private prisma: PrismaService) {}

  async check() {
    const checks: Record<string, string> = {};
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      checks.db = 'ok';
    } catch (e: any) {
      checks.db = `error: ${e.message}`;
    }
    try {
      await fs.access(UPLOAD_ROOT);
      checks.disk = 'ok';
    } catch (e: any) {
      checks.disk = `error: ${e.message}`;
    }
    return checks;
  }
}

@Controller('health')
@SkipThrottle()
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  async get() {
    const checks = await this.health.check();
    const allOk = Object.values(checks).every((v) => v === 'ok');
    return {
      status: allOk ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      uptime: Math.round(process.uptime()),
      checks,
    };
  }
}
