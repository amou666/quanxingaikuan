import { Module, Global } from '@nestjs/common';
import { PublicFeaturePricingController } from './feature-pricing.controller';
import { FeaturePricingService } from './feature-pricing.service';
import { PaginationHelper } from './pagination.helper';
import { ApiKeyVaultService } from './api-key-vault.service';

@Global()
@Module({
  controllers: [PublicFeaturePricingController],
  providers: [FeaturePricingService, PaginationHelper, ApiKeyVaultService],
  exports: [FeaturePricingService, PaginationHelper, ApiKeyVaultService],
})
export class CommonModule {}
