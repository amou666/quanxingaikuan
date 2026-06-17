import { Injectable } from '@nestjs/common';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

const SUPPORTED_PROVIDERS = new Set(['apiyi', 'toapis', 'custom']);

@Injectable()
export class ApiKeyVaultService {
  constructor(private prisma: PrismaService) {}

  normalizeProvider(provider: string) {
    const normalized = provider.trim().toLowerCase();
    if (!SUPPORTED_PROVIDERS.has(normalized)) {
      throw new Error('不支持的提供商');
    }
    return normalized;
  }

  async getUserApiKey(userId: number | undefined | null, provider: string) {
    if (!userId) return '';
    const normalized = this.normalizeProvider(provider);
    const credential = await this.prisma.userProviderCredential.findUnique({
      where: { userId_provider: { userId, provider: normalized } },
    });
    if (!credential) return '';
    return this.decrypt(credential.apiKeyCipher);
  }

  async listUserCredentials(userId: number) {
    const rows = await this.prisma.userProviderCredential.findMany({
      where: { userId },
      orderBy: { provider: 'asc' },
      select: {
        id: true,
        provider: true,
        apiKeyPreview: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    return rows.map((row) => ({
      ...row,
      configured: true,
    }));
  }

  async upsertUserApiKey(userId: number, provider: string, apiKey: string) {
    const normalized = this.normalizeProvider(provider);
    const cleanKey = apiKey.trim();
    if (cleanKey.length < 8) {
      throw new Error('API Key 太短');
    }
    const data = {
      apiKeyCipher: this.encrypt(cleanKey),
      apiKeyPreview: this.preview(cleanKey),
    };
    return this.prisma.userProviderCredential.upsert({
      where: { userId_provider: { userId, provider: normalized } },
      create: { userId, provider: normalized, ...data },
      update: data,
      select: {
        id: true,
        provider: true,
        apiKeyPreview: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async deleteUserApiKey(userId: number, provider: string) {
    const normalized = this.normalizeProvider(provider);
    await this.prisma.userProviderCredential.deleteMany({
      where: { userId, provider: normalized },
    });
    return { success: true };
  }

  private preview(apiKey: string) {
    if (apiKey.length <= 8) return '****';
    return `${apiKey.slice(0, 4)}...${apiKey.slice(-4)}`;
  }

  private secretKey() {
    const secret = process.env.USER_API_KEY_SECRET
      || (process.env.NODE_ENV === 'production' ? '' : process.env.JWT_SECRET)
      || 'fashionai-dev-api-key-secret';
    if (!secret) {
      throw new Error('生产环境必须配置 USER_API_KEY_SECRET 后才能保存或读取用户 API Key');
    }
    return createHash('sha256').update(secret).digest();
  }

  private encrypt(value: string) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.secretKey(), iv);
    const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return [
      'v1',
      iv.toString('base64url'),
      tag.toString('base64url'),
      encrypted.toString('base64url'),
    ].join(':');
  }

  private decrypt(value: string) {
    const [version, ivRaw, tagRaw, encryptedRaw] = value.split(':');
    if (version !== 'v1' || !ivRaw || !tagRaw || !encryptedRaw) {
      throw new Error('用户 API Key 密文格式无效');
    }
    const decipher = createDecipheriv(
      'aes-256-gcm',
      this.secretKey(),
      Buffer.from(ivRaw, 'base64url'),
    );
    decipher.setAuthTag(Buffer.from(tagRaw, 'base64url'));
    return Buffer.concat([
      decipher.update(Buffer.from(encryptedRaw, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  }
}
