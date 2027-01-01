import {
  Body,
  Controller,
  Get,
  Inject,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../users/entities/user.entity';
import { TestCloudNotificationDto } from './dto/test-cloud-notification.dto';
import {
  CLOUD_NOTIFICATION_SENDER,
  type CloudNotificationSender,
} from './interfaces/cloud-notification-sender.interface';

@UseGuards(JwtAuthGuard)
@Controller('cloud-notifications')
export class CloudNotificationsController {
  constructor(
    @Inject(CLOUD_NOTIFICATION_SENDER)
    private readonly cloudNotificationSender: CloudNotificationSender,
  ) {}

  @Get('status')
  getStatus() {
    return this.cloudNotificationSender.getChannelStatus();
  }

  @Post('test')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.AGENT)
  async sendTest(
    @Body() dto: TestCloudNotificationDto,
    @Req() req: any,
  ) {
    const results = await this.cloudNotificationSender.sendTestNotification({
      email: dto.email ?? req.user.email,
      message: dto.message,
    });

    return {
      status: this.cloudNotificationSender.getChannelStatus(),
      results,
    };
  }
}
