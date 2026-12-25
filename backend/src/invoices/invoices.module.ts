import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Invoice } from './entities/invoice.entity';
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from './invoices.service';
import { OrdersModule } from '../orders/orders.module';
import { ShipmentsModule } from '../shipments/shipments.module';

@Module({
  imports: [TypeOrmModule.forFeature([Invoice]), OrdersModule, ShipmentsModule],
  controllers: [InvoicesController],
  providers: [InvoicesService],
  exports: [TypeOrmModule],
})
export class InvoicesModule {}
