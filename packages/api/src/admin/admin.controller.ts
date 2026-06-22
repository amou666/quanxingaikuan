import { Controller, Get, Post, Put, Patch, Delete, Param, Body, Query, UseGuards, ParseIntPipe } from '@nestjs/common';
import { IsNumber, IsOptional, IsBoolean, IsString, Min, Max, IsIn, MaxLength, MinLength } from 'class-validator';
import { AdminService } from './admin.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AdminRolesGuard } from '../common/guards/admin-roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../common/types/auth-user';

class AddPointsDto {
  @IsNumber()
  @Min(1)
  @Max(100000)
  amount!: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  reason?: string;
}

class UpdateUserDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  nickname?: string;

  @IsOptional()
  @IsString()
  @IsIn(['active', 'disabled'])
  status?: string;

  @IsOptional()
  @IsString()
  @IsIn(['user', 'admin'])
  role?: string;

  @IsOptional()
  @IsString()
  @IsIn(['fashion', 'jewelry'])
  businessDomain?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  password?: string;
}

class SetUserProviderKeyDto {
  @IsString()
  @MinLength(8)
  @MaxLength(300)
  apiKey!: string;
}

class UpdateModelDto {
  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  costPerCall?: number;
}

class CreateOptionDto {
  @IsString()
  @IsIn([
    'gender',
    'category',
    'material_category',
    'material',
    'series_direction',
    'series_variation',
    'series_channel',
    'series_price_band',
    'series_audience',
    'series_season',
    'series_cost_level',
    'series_hook_type',
    'series_assortment',
    'add_element_selling_direction',
    'add_element_position',
    'add_element_detail_type',
    'add_element_cost_level',
    'pattern_fusion_mode',
    'pattern_intensity',
    'sample_size_preset',
    'sample_size_range_preset',
    'try_on_gender',
    'try_on_country',
    'try_on_age',
    'try_on_height',
    'try_on_hairstyle',
    'try_on_skin_tone',
    'try_on_body_type',
    'try_on_face_shape',
    'try_on_model_style',
    'try_on_scene',
  ])
  type!: string;

  @IsString()
  key!: string;

  @IsString()
  label!: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsNumber()
  sortOrder?: number;
}

class UpdateOptionDto {
  @IsOptional()
  @IsString()
  key?: string;

  @IsOptional()
  @IsString()
  label?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsNumber()
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;
}

@Controller('admin')
@UseGuards(JwtAuthGuard, AdminRolesGuard)
export class AdminController {
  constructor(private adminService: AdminService) {}

  @Get('dashboard')
  getDashboard() {
    return this.adminService.getDashboard();
  }

  @Get('users')
  getUsers(
    @Query('page') page: number = 1,
    @Query('pageSize') pageSize: number = 20,
    @Query('search') search?: string,
  ) {
    return this.adminService.getUsers(page, pageSize, search);
  }

  @Post('users/:id/points')
  addPoints(@Param('id', ParseIntPipe) id: number, @Body() dto: AddPointsDto) {
    return this.adminService.addPoints(id, dto.amount, dto.reason);
  }

  @Patch('users/:id')
  updateUser(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.adminService.updateUser(id, dto, user.id);
  }

  @Put('users/:id/provider-keys/:provider')
  setUserProviderKey(
    @Param('id', ParseIntPipe) id: number,
    @Param('provider') provider: string,
    @Body() dto: SetUserProviderKeyDto,
  ) {
    return this.adminService.setUserProviderKey(id, provider, dto.apiKey);
  }

  @Delete('users/:id/provider-keys/:provider')
  deleteUserProviderKey(@Param('id', ParseIntPipe) id: number, @Param('provider') provider: string) {
    return this.adminService.deleteUserProviderKey(id, provider);
  }

  @Get('tasks')
  getTasks(
    @Query('page') page: number = 1,
    @Query('pageSize') pageSize: number = 20,
    @Query('status') status?: string,
    @Query('feature') feature?: string,
  ) {
    return this.adminService.getTasks(page, pageSize, status, feature);
  }

  @Get('images')
  getImages(
    @Query('page') page: number = 1,
    @Query('pageSize') pageSize: number = 20,
    @Query('type') type?: string,
  ) {
    return this.adminService.getImages(page, pageSize, type);
  }

  @Get('models')
  getModels() {
    return this.adminService.getModels();
  }

  @Patch('models/:id')
  updateModel(@Param('id', ParseIntPipe) id: number, @Body() body: UpdateModelDto) {
    return this.adminService.updateModel(id, body);
  }

  @Get('options')
  getOptions(@Query('type') type?: string) {
    return this.adminService.getOptions(type);
  }

  @Post('options')
  createOption(@Body() dto: CreateOptionDto) {
    return this.adminService.createOption(dto);
  }

  @Patch('options/:id')
  updateOption(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateOptionDto) {
    return this.adminService.updateOption(id, dto);
  }

  @Delete('options/:id')
  deleteOption(@Param('id', ParseIntPipe) id: number) {
    return this.adminService.deleteOption(id);
  }

  @Post('options/seed')
  seedOptions() {
    return this.adminService.seedOptions();
  }
}
