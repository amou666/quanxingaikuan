import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { OptionsController } from './options.controller';
import { FeaturePricingController } from './feature-pricing.controller';
import { AdminService } from './admin.service';

@Module({
  controllers: [AdminController, OptionsController, FeaturePricingController],
  providers: [AdminService],
})
export class AdminModule {}
