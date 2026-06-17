import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ApiKeyVaultService } from '../common/api-key-vault.service';

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private apiKeyVault: ApiKeyVaultService,
  ) {}

  async getPointsLog(userId: number, page: number, pageSize: number) {
    const skip = (page - 1) * pageSize;
    const [items, total] = await Promise.all([
      this.prisma.pointsTransaction.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.pointsTransaction.count({ where: { userId } }),
    ]);

    return { items, total, page, pageSize };
  }

  getProviderKeys(userId: number) {
    return this.apiKeyVault.listUserCredentials(userId);
  }

  async setProviderKey(userId: number, provider: string, apiKey: string) {
    try {
      return await this.apiKeyVault.upsertUserApiKey(userId, provider, apiKey);
    } catch (error: any) {
      throw new BadRequestException(error?.message || '保存 API Key 失败');
    }
  }

  async deleteProviderKey(userId: number, provider: string) {
    try {
      return await this.apiKeyVault.deleteUserApiKey(userId, provider);
    } catch (error: any) {
      throw new BadRequestException(error?.message || '删除 API Key 失败');
    }
  }
}
