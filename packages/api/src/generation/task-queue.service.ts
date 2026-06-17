import { Injectable, Logger, OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Queue, Worker, type ConnectionOptions, type JobsOptions } from 'bullmq';

/**
 * Lightweight in-process task queue with:
 * - Configurable concurrency limit
 * - Startup recovery: re-queues stuck queued/processing tasks
 * - Graceful drain on process signals
 *
 * For a production multi-instance deployment, replace with BullMQ + Redis.
 */
@Injectable()
export class TaskQueueService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(TaskQueueService.name);
  private queue: string[] = [];
  private queuedIds = new Set<string>();
  private activeIds = new Set<string>();
  private activeCount = 0;
  private readonly maxConcurrency: number;
  private readonly lockTimeoutMs: number;
  private readonly redisUrl = process.env.REDIS_URL || '';
  private readonly useRedis = Boolean(process.env.REDIS_URL);
  private redisConnection: ConnectionOptions | null = null;
  private redisQueue: Queue | null = null;
  private redisWorker: Worker | null = null;
  private redisReady = false;

  private handler: ((taskId: string, context?: { finalAttempt: boolean }) => Promise<void>) | null = null;

  constructor(private prisma: PrismaService) {
    this.maxConcurrency = Number(process.env.TASK_CONCURRENCY) || 2;
    this.lockTimeoutMs = Number(process.env.TASK_LOCK_TIMEOUT_MS || 30 * 60 * 1000);
  }

  /** Register the actual processing function (GenerationService.processGeneration) */
  setHandler(fn: (taskId: string, context?: { finalAttempt: boolean }) => Promise<void>) {
    this.handler = fn;
    void this.ensureRedisWorker();
    this.processNext();
  }

  async onModuleInit() {
    if (this.useRedis) {
      try {
        await this.ensureRedisQueue();
        this.logger.log('Task queue using Redis/BullMQ');
      } catch (err: any) {
        this.logger.error(`Redis queue unavailable, falling back to in-process queue: ${err.message}`);
      }
    }
    await this.recoverStuckTasks();
  }

  async onApplicationShutdown() {
    await this.closeRedis();
    await this.drainActiveTasks();
  }

  /** Enqueue a task for processing */
  enqueue(taskId: string) {
    if (this.useRedis) {
      void this.enqueueRedis(taskId);
      return;
    }
    this.enqueueMemory(taskId);
  }

  private async ensureRedisQueue() {
    if (!this.useRedis || this.redisReady) return;
    this.redisConnection = {
      url: this.redisUrl,
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
    } as ConnectionOptions;
    const connection = this.redisConnection;
    this.redisQueue = new Queue('fashion-generation', { connection });
    await this.redisQueue.waitUntilReady();
    this.redisReady = true;
  }

  private async ensureRedisWorker() {
    if (!this.useRedis || !this.handler || this.redisWorker) return;
    await this.ensureRedisQueue();
    const connection = this.redisConnection!;
    this.redisWorker = new Worker(
      'fashion-generation',
      async (job) => {
        const taskId = String(job.data?.taskId || job.id || '');
        if (!taskId) return;
        const attempts = Number(job.opts.attempts || 1);
        const finalAttempt = job.attemptsMade + 1 >= attempts;
        await this.handler!(taskId, { finalAttempt });
      },
      { connection, concurrency: this.maxConcurrency },
    );
    await this.redisWorker.waitUntilReady();
    this.redisWorker.on('failed', (job, err) => {
      this.logger.error(`Redis task ${job?.id || 'unknown'} failed: ${err.message}`);
    });
  }

  private async enqueueRedis(taskId: string) {
    try {
      await this.ensureRedisQueue();
      const opts: JobsOptions = {
        jobId: taskId,
        attempts: Number(process.env.TASK_ATTEMPTS || 2),
        backoff: { type: 'exponential', delay: 3000 },
        removeOnComplete: { count: 500 },
        removeOnFail: { count: 500 },
      };
      await this.redisQueue!.add('generation', { taskId }, opts);
      this.logger.log(`Task ${taskId} enqueued in Redis`);
    } catch (err: any) {
      this.logger.error(`Redis enqueue failed for ${taskId}: ${err.message}`);
      this.redisReady = false;
      await this.redisQueue?.close().catch(() => undefined);
      this.redisQueue = null;
      this.logger.warn('Falling back to in-process queue for this task');
      this.enqueueMemory(taskId);
    }
  }

  private enqueueMemory(taskId: string) {
    if (this.queuedIds.has(taskId) || this.activeIds.has(taskId)) return;
    this.queue.push(taskId);
    this.queuedIds.add(taskId);
    this.logger.log(`Task ${taskId} enqueued (queue=${this.queue.length}, active=${this.activeCount})`);
    this.processNext();
  }

  /** On startup, find tasks stuck in queued/processing and re-queue them */
  private async recoverStuckTasks() {
    try {
      const staleLockedBefore = new Date(Date.now() - this.lockTimeoutMs);
      const stuckTasks = await this.prisma.generationTask.findMany({
        where: {
          OR: [
            { status: 'queued' },
            {
              status: 'processing',
              OR: [
                { lockedAt: null },
                { lockedAt: { lt: staleLockedBefore } },
              ],
            },
          ],
        },
        orderBy: { createdAt: 'asc' },
        select: { id: true, status: true, lockedAt: true },
      });

      if (stuckTasks.length === 0) return;

      this.logger.warn(`Found ${stuckTasks.length} stuck task(s), re-queuing...`);

      // Reset processing tasks back to queued
      for (const task of stuckTasks) {
        if (task.status === 'processing') {
          await this.prisma.generationTask.update({
            where: { id: task.id },
            data: { status: 'queued', lockedAt: null },
          });
        }
        this.enqueue(task.id);
      }

      // Start processing
      this.processNext();
    } catch (err: any) {
      this.logger.error(`Task recovery failed: ${err.message}`);
    }
  }

  private processNext() {
    if (!this.handler) {
      this.logger.warn(`Task queue handler not ready, pending=${this.queue.length}`);
      return;
    }

    while (this.activeCount < this.maxConcurrency && this.queue.length > 0) {
      const taskId = this.queue.shift()!;
      this.queuedIds.delete(taskId);
      this.activeIds.add(taskId);
      this.activeCount++;

      this.processOne(taskId)
        .catch((err) => {
          this.logger.error(`Task ${taskId} queue processing error: ${err.message}`);
        })
        .finally(() => {
          this.activeIds.delete(taskId);
          this.activeCount--;
          this.processNext();
        });
    }
  }

  private async processOne(taskId: string) {
    if (!this.handler) {
      this.logger.error(`No handler registered, cannot process task ${taskId}`);
      this.activeIds.delete(taskId);
      if (!this.queuedIds.has(taskId)) {
        this.queue.unshift(taskId);
        this.queuedIds.add(taskId);
      }
      return;
    }

    try {
      await this.handler(taskId, { finalAttempt: true });
    } catch (err: any) {
      // Handler should mark task as failed internally, but just in case
      this.logger.error(`Handler threw for task ${taskId}: ${err.message}`);
      try {
        await this.prisma.generationTask.update({
          where: { id: taskId },
          data: { status: 'failed' },
        });
      } catch {
        // Task may already be updated
      }
    }
  }

  private async drainActiveTasks() {
    this.logger.log('Shutting down task queue, waiting for active tasks...');
    let waited = 0;
    while (this.activeCount > 0 && waited < 10000) {
      await new Promise((r) => setTimeout(r, 500));
      waited += 500;
    }
    this.logger.log(`Queue shutdown complete (active=${this.activeCount}, pending=${this.queue.length})`);
  }

  /** Get current queue stats (useful for admin/health) */
  getStats() {
    return {
      mode: this.useRedis ? 'redis' : 'memory',
      pending: this.queue.length,
      active: this.activeCount,
      maxConcurrency: this.maxConcurrency,
    };
  }

  private async closeRedis() {
    await this.redisWorker?.close().catch(() => undefined);
    await this.redisQueue?.close().catch(() => undefined);
  }
}
