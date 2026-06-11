import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import {
  IsArray,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../common/types/auth-user';
import { SelectionBoardService } from './selection-board.service';

const selectionStatuses = ['candidate', 'shortlisted', 'rejected', 'sampling', 'listing'] as const;
const sampleStatuses = ['todo', 'sampling', 'revising', 'confirmed', 'cancelled'] as const;

class AddSelectionItemDto {
  @IsString()
  @IsNotEmpty()
  imageId!: string;

  @IsOptional()
  @IsString()
  sourceTaskId?: string;

  @IsOptional()
  @IsString()
  styleProjectId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

class UpdateSelectionItemDto {
  @IsOptional()
  @IsIn(selectionStatuses)
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  decisionTag?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

class ScoreDto {
  @IsOptional()
  @IsString()
  @MaxLength(50)
  channel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  targetPrice?: string;
}

class CompetitorDto {
  @IsOptional()
  @IsString()
  competitorImageId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  competitorNotes?: string;
}

class BusinessAnalysisDto extends ScoreDto {
  @IsOptional()
  @IsString()
  @MaxLength(50)
  platform?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  audience?: string;
}

class SampleTaskDto {
  @IsOptional()
  @IsIn(sampleStatuses)
  status?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  factoryName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  quoteAmount?: string;

  @IsOptional()
  @IsString()
  dueDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  packageItems?: string[];

  @IsOptional()
  packageSnapshot?: Record<string, any>;
}

@Controller('selection-board/public')
export class SelectionBoardPublicController {
  constructor(private readonly selectionBoardService: SelectionBoardService) {}

  @Get('shares/:token')
  getPublicItem(@Param('token') token: string) {
    return this.selectionBoardService.getPublicItem(token);
  }
}

@Controller('selection-board')
@UseGuards(JwtAuthGuard)
export class SelectionBoardController {
  constructor(private readonly selectionBoardService: SelectionBoardService) {}

  @Post('items')
  addItem(@CurrentUser() user: AuthenticatedUser, @Body() dto: AddSelectionItemDto) {
    return this.selectionBoardService.addItem(user.id, dto);
  }

  @Get('items')
  listItems(
    @CurrentUser() user: AuthenticatedUser,
    @Query('page') page: number = 1,
    @Query('pageSize') pageSize: number = 20,
    @Query('status') status?: string,
    @Query('styleProjectId') styleProjectId?: string,
    @Query('q') q?: string,
  ) {
    return this.selectionBoardService.listItems(user.id, {
      page: Number(page),
      pageSize: Number(pageSize),
      status,
      styleProjectId,
      q,
    });
  }

  @Get('items/:id')
  getItem(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.selectionBoardService.getItem(user.id, id);
  }

  @Post('items/:id/share')
  createShare(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.selectionBoardService.createShare(user.id, id);
  }

  @Delete('items/:id/share')
  disableShare(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.selectionBoardService.disableShare(user.id, id);
  }

  @Patch('items/:id')
  updateItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateSelectionItemDto,
  ) {
    return this.selectionBoardService.updateItem(user.id, id, dto);
  }

  @Delete('items/:id')
  deleteItem(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.selectionBoardService.deleteItem(user.id, id);
  }

  @Post('items/:id/business-analysis')
  businessAnalysis(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: BusinessAnalysisDto,
  ) {
    return this.selectionBoardService.analyzeBusinessPack(user.id, id, dto);
  }

  @Post('items/:id/competitor-analysis')
  competitorAnalysis(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CompetitorDto,
  ) {
    return this.selectionBoardService.analyzeCompetitor(user.id, id, dto);
  }

  @Post('items/:id/sample-task')
  createSampleTask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: SampleTaskDto,
  ) {
    return this.selectionBoardService.createSampleTask(user.id, id, dto);
  }

  @Get('sample-tasks')
  listSampleTasks(
    @CurrentUser() user: AuthenticatedUser,
    @Query('page') page: number = 1,
    @Query('pageSize') pageSize: number = 20,
    @Query('status') status?: string,
  ) {
    return this.selectionBoardService.listSampleTasks(user.id, {
      page: Number(page),
      pageSize: Number(pageSize),
      status,
    });
  }

  @Patch('sample-tasks/:id')
  updateSampleTask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: SampleTaskDto,
  ) {
    return this.selectionBoardService.updateSampleTask(user.id, id, dto);
  }
}
