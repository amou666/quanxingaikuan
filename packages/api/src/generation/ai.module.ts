import { Module } from '@nestjs/common';
import { AiClientService } from './ai-client.service';
import { PromptBuilderService } from './prompt-builder.service';
import { SuggestionPromptService } from './suggestion-prompt.service';

/**
 * A5 修复：把 AI 相关 services 拆到独立 AiModule。
 * - GenerationCoreModule: 任务 CRUD + 队列
 * - AiModule (本文件): AI 调用 + Prompt 构建 + 建议生成
 *
 * AiModule 被 GenerationCoreModule 引用，二者形成清晰的关注点分离。
 */
@Module({
  providers: [AiClientService, PromptBuilderService, SuggestionPromptService],
  exports: [AiClientService, PromptBuilderService, SuggestionPromptService],
})
export class AiModule {}
