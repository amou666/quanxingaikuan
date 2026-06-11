import { Module, Global } from '@nestjs/common';
import { PublicFeaturePricingController } from './feature-pricing.controller';
import { FeaturePricingService } from './feature-pricing.service';
import { PaginationHelper } from './pagination.helper';

@Global()
@Module({
  controllers: [PublicFeaturePricingController],
  providers: [FeaturePricingService, PaginationHelper],
  exports: [FeaturePricingService, PaginationHelper],
})
export class CommonModule {}
