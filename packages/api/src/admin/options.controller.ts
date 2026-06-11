import { Controller, Get, Query } from '@nestjs/common';
import { AdminService } from './admin.service';

@Controller('options')
export class OptionsController {
  constructor(private adminService: AdminService) {}

  @Get()
  getOptions(@Query('type') type?: string) {
    return this.adminService.getOptions(type, true);
  }
}
