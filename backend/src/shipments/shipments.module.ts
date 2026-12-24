
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Shipment } from './entities/shipment.entity';
import { ShipmentItem } from './entities/shipment-item.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Shipment, ShipmentItem])],
  exports: [TypeOrmModule],
})
export class ShipmentsModule {}
