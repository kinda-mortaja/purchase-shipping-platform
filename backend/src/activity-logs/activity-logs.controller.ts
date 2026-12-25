import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';

import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard';
import { PaginationDto } from '../common/dto/pagination.dto/pagination.dto';
import { ActivityLogsService } from './activity-logs.service';

@UseGuards(JwtAuthGuard)
@Controller('activity-logs')
export class ActivityLogsController {
  constructor(private readonly activityLogsService: ActivityLogsService) {}

  @Get()
  findAll(@Query() query: PaginationDto, @Req() req: any) {
    return this.activityLogsService.findAll(query, req.user);
  }
}
