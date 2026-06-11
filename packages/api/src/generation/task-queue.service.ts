import { Injectable, Logger, OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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

  private handler: ((taskId: string) => Promise<void>) | null = null;

  constructor(private prisma: PrismaService) {
    this.maxConcurrency = Number(process.env.TASK_CONCURRENCY) || 2;
  }

  /** Register the actual processing function (GenerationService.processGeneration) */
  setHandler(fn: (taskId: string) => Promise<void>) {
    this.handler = fn;
    this.processNext();
  }

  async onModuleInit() {
    await this.recoverStuckTasks();
  }

  async onApplicationShutdown() {
    await this.drainActiveTasks();
  }

  /** Enqueue a task for processing */
  enqueue(taskId: string) {
    if (this.queuedIds.has(taskId) || this.activeIds.has(taskId)) return;
    this.queue.push(taskId);
    this.queuedIds.add(taskId);
    this.logger.log(`Task ${taskId} enqueued (queue=${this.queue.length}, active=${this.activeCount})`);
    this.processNext();
  }

  /** On startup, find tasks stuck in queued/processing and re-queue them */
  private async recoverStuckTasks() {
    try {
      const stuckTasks = await this.prisma.generationTask.findMany({
        where: { status: { in: ['queued', 'processing'] } },
        orderBy: { createdAt: 'asc' },
        select: { id: true, status: true },
      });

      if (stuckTasks.length === 0) return;

      this.logger.warn(`Found ${stuckTasks.length} stuck task(s), re-queuing...`);

      // Reset processing tasks back to queued
      for (const task of stuckTasks) {
        if (task.status === 'processing') {
          await this.prisma.generationTask.update({
            where: { id: task.id },
            data: { status: 'queued' },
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
      await this.handler(taskId);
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
      pending: this.queue.length,
      active: this.activeCount,
      maxConcurrency: this.maxConcurrency,
    };
  }
}
