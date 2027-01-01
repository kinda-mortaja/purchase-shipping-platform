import { Module } from '@nestjs/common';

import { RolesGuard } from '../auth/guards/roles.guard';
import { CloudNotificationsController } from './cloud-notifications.controller';
import { CloudNotificationsService } from './cloud-notifications.service';
import { CLOUD_NOTIFICATION_SENDER } from './interfaces/cloud-notification-sender.interface';

@Module({
  controllers: [CloudNotificationsController],
  providers: [
    CloudNotificationsService,
    RolesGuard,
    {
      provide: CLOUD_NOTIFICATION_SENDER,
      useExisting: CloudNotificationsService,
    },
  ],
  exports: [CloudNotificationsService, CLOUD_NOTIFICATION_SENDER],
})
export class CloudNotificationsModule {}
