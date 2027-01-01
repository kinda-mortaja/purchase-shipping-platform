
import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { RolesGuard } from '../auth/guards/roles.guard';
import { CloudNotificationsModule } from '../cloud-notifications/cloud-notifications.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { OrdersModule } from '../orders/orders.module';
import { Shipment } from './entities/shipment.entity';
import { ShipmentItem } from './entities/shipment-item.entity';
import { ShipmentsController } from './shipments.controller';
import { ShipmentsService } from './shipments.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Shipment, ShipmentItem]),
    forwardRef(() => OrdersModule),
    NotificationsModule,
    CloudNotificationsModule,
  ],
  controllers: [ShipmentsController],
  providers: [ShipmentsService, RolesGuard],
  exports: [TypeOrmModule, ShipmentsService],
})
export class ShipmentsModule {}
