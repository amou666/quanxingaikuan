import { Controller, Post, Body } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IsString, IsNotEmpty, IsOptional, MaxLength, MinLength, IsIn } from 'class-validator';
import { AuthService } from './auth.service';

class LoginDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  account?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  password?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(12)
  code?: string;
}

class RegisterDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  account!: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  @MaxLength(64)
  password!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  nickname?: string;

  @IsOptional()
  @IsIn(['fashion', 'jewelry'])
  businessDomain?: 'fashion' | 'jewelry';
}

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Throttle({ default: { limit: 8, ttl: 60_000 } })
  @Post('login')
  async login(@Body() dto: LoginDto) {
    if (dto.account && dto.password) {
      return this.authService.loginWithPassword(dto.account, dto.password);
    }
    if (dto.phone && dto.code) {
      return this.authService.login(dto.phone, dto.code);
    }
    return this.authService.loginWithPassword(dto.account || '', dto.password || '');
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('register')
  async register(@Body() dto: RegisterDto) {
    return this.authService.register(dto.account, dto.password, dto.nickname, dto.businessDomain || 'fashion');
  }
}
