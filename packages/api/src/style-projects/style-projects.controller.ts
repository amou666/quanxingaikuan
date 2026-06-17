import { Controller, Post, Get, Patch, Delete, Param, Body, Query, UseGuards } from '@nestjs/common';
import { IsArray, IsNotEmpty, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';
import { StyleProjectsService } from './style-projects.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../common/types/auth-user';
import { Throttle } from '@nestjs/throttler';

class CreateProjectDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;
}

class UpdateProjectDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  styleNo?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  season?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  workflowStatus?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsString()
  activeReferenceImageId?: string | null;

  @IsOptional()
  @IsObject()
  workbenchState?: Record<string, any> | null;
}

class SetActiveReferenceDto {
  @IsOptional()
  @IsString()
  imageId?: string | null;
}

class SetWorkbenchStateDto {
  @IsOptional()
  @IsObject()
  state?: Record<string, any> | null;
}

@Controller('style-projects')
@UseGuards(JwtAuthGuard)
export class StyleProjectsController {
  constructor(private styleProjectsService: StyleProjectsService) {}

  @Post()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateProjectDto) {
    return this.styleProjectsService.create(user.id, dto.name);
  }

  @Get()
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('page') page: number = 1,
    @Query('pageSize') pageSize: number = 20,
    @Query('q') q?: string,
    @Query('since') since?: string,
  ) {
    return this.styleProjectsService.list(user.id, { page: Number(page), pageSize: Number(pageSize), q, since });
  }

  @Get(':id')
  async get(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.styleProjectsService.get(id, user.id);
  }

  @Get(':id/images')
  async listImages(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query('role') role?: string,
    @Query('page') page: number = 1,
    @Query('pageSize') pageSize: number = 24,
  ) {
    return this.styleProjectsService.listImages(id, user.id, {
      role,
      page: Number(page),
      pageSize: Number(pageSize),
    });
  }

  @Patch(':id')
  async update(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.styleProjectsService.update(id, user.id, dto);
  }

  @Patch(':id/active-reference')
  async setActiveReference(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SetActiveReferenceDto,
  ) {
    return this.styleProjectsService.setActiveReferenceImage(id, user.id, dto.imageId ?? null);
  }

  @Patch(':id/workbench-state')
  async setWorkbenchState(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SetWorkbenchStateDto,
  ) {
    return this.styleProjectsService.setWorkbenchState(id, user.id, dto.state ?? null);
  }

  @Delete(':id')
  async delete(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.styleProjectsService.delete(id, user.id);
  }
}
