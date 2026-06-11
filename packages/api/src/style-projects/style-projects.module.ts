import { Module } from '@nestjs/common';
import { StyleProjectsController } from './style-projects.controller';
import { StyleProjectsService } from './style-projects.service';

@Module({
  controllers: [StyleProjectsController],
  providers: [StyleProjectsService],
  exports: [StyleProjectsService],
})
export class StyleProjectsModule {}
