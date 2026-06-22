import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Param,
  Query,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { IsString, IsNotEmpty, IsOptional, IsIn } from 'class-validator';
import { ImagesService } from './images.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../common/types/auth-user';

const MAX_UPLOAD_FILE_SIZE = Number(process.env.MAX_FILE_SIZE || 10 * 1024 * 1024);

class MoveImageDto {
  @IsString()
  @IsNotEmpty()
  styleProjectId!: string;
}

class ReplaceImageFileDto {
  @IsString()
  @IsNotEmpty()
  sourceImageId!: string;
}

class FactoryParamsContextDto {
  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  material?: string;

  @IsOptional()
  @IsString()
  @IsIn(['men', 'women', 'boys', 'girls', 'unisex'])
  gender?: string;

  @IsOptional()
  @IsString()
  audience?: string;

  @IsOptional()
  @IsString()
  sampleSize?: string;

  @IsOptional()
  @IsString()
  sizeRange?: string;
}

@Controller('images')
@UseGuards(JwtAuthGuard)
export class ImagesController {
  constructor(private imagesService: ImagesService) {}

  /**
   * 上传图片限流：每用户每分钟最多 20 张。
   */
  @Post('upload')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_UPLOAD_FILE_SIZE },
      fileFilter: (_req, file, cb) => {
        const allowed = ['image/jpeg', 'image/png', 'image/webp'];
        if (allowed.includes(file.mimetype)) {
          cb(null, true);
        } else {
          cb(new BadRequestException('仅支持 JPG、PNG、WEBP 格式'), false);
        }
      },
    }),
  )
  async upload(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: any,
  ) {
    if (!file) {
      throw new BadRequestException('未上传文件');
    }
    return this.imagesService.upload(file, user.id, {
      styleProjectId: body?.styleProjectId || undefined,
      role: body?.role || undefined,
      sourceTaskId: body?.sourceTaskId || undefined,
      createProject: body?.createProject === 'true',
    });
  }

  @Get()
  async list(
    @CurrentUser() user: AuthenticatedUser,
    @Query('type') type?: string,
    @Query('styleProjectId') styleProjectId?: string,
    @Query('role') role?: string,
    @Query('q') q?: string,
    @Query('since') since?: string,
    @Query('page') page: number = 1,
    @Query('pageSize') pageSize: number = 20,
  ) {
    return this.imagesService.list(user.id, {
      type,
      styleProjectId,
      role,
      q,
      since,
      page: Number(page),
      pageSize: Number(pageSize),
    });
  }

  @Get(':id')
  async getImage(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.imagesService.getImage(id, user.id);
  }

  @Post(':id/copy')
  async copyImageToProject(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: MoveImageDto,
  ) {
    return this.imagesService.copyImageToProject(id, user.id, body.styleProjectId);
  }

  @Post(':id/replace-file')
  async replaceImageFile(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: ReplaceImageFileDto,
  ) {
    return this.imagesService.replaceImageFile(id, user.id, body.sourceImageId);
  }

  @Patch(':id')
  async moveImage(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: MoveImageDto,
  ) {
    return this.imagesService.moveImage(id, user.id, body.styleProjectId);
  }

  /**
   * AI 智能分析（图片扣积分入口）。每用户每分钟最多 5 次。
   */
  @Post(':id/analyze')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async analyze(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.imagesService.analyze(id, user.id);
  }

  @Delete(':id')
  async deleteImage(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.imagesService.deleteImage(id, user.id);
  }

  @Post(':id/factory-params')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async analyzeFactoryParams(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: FactoryParamsContextDto,
  ) {
    return this.imagesService.analyzeFactoryParams(id, user.id, body);
  }
}
