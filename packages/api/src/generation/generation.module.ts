import { Module } from '@nestjs/common';
import { GenerationController } from './generation.controller';
import { GenerationService } from './generation.service';
import { TaskQueueService } from './task-queue.service';
import { AiModule } from './ai.module';

/**
 * A5 修复：拆分后 GenerationModule 只剩"任务编排"职责。
 * 所有 AI 相关逻辑在 AiModule 中。
 *
 * 关键：把 AiModule 再次 re-export，这样导入 GenerationModule 的下游模块
 * （如 ImagesModule）也能拿到 AiClientService / PromptBuilderService / SuggestionPromptService。
 * 否则 A5 拆分后 ImagesService 会因找不到 AiClientService 而启动失败。
 */
@Module({
  imports: [AiModule],
  controllers: [GenerationController],
  providers: [GenerationService, TaskQueueService],
  exports: [GenerationService, TaskQueueService, AiModule],
})
export class GenerationModule {}
