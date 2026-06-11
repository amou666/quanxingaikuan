import { Module } from '@nestjs/common';
import { SelectionBoardController, SelectionBoardPublicController } from './selection-board.controller';
import { SelectionBoardService } from './selection-board.service';
import { PrismaModule } from '../prisma/prisma.module';
import { CommonModule } from '../common/common.module';
import { AiModule } from '../generation/ai.module';

@Module({
  imports: [PrismaModule, CommonModule, AiModule],
  controllers: [SelectionBoardController, SelectionBoardPublicController],
  providers: [SelectionBoardService],
  exports: [SelectionBoardService],
})
export class SelectionBoardModule {}
