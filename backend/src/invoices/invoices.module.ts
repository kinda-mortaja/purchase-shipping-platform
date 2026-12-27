import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Invoice } from './entities/invoice.entity';
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from './invoices.service';
import { Order } from '../orders/entities/order.entity';
import { ShipmentItem } from '../shipments/entities/shipment-item.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Invoice, Order, ShipmentItem])],
  controllers: [InvoicesController],
  providers: [InvoicesService],
  exports: [TypeOrmModule],
})
export class InvoicesModule {}
