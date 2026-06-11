import { Controller, Get, UseGuards } from '@nestjs/common';
import { FeaturePricingService } from './feature-pricing.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@Controller('feature-pricing')
@UseGuards(JwtAuthGuard)
export class PublicFeaturePricingController {
  constructor(private readonly featurePricing: FeaturePricingService) {}

  @Get()
  list() {
    return this.featurePricing.listAll();
  }
}
