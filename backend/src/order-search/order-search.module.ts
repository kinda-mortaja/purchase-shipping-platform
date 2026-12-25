import { Module } from '@nestjs/common';

import { OrdersModule } from '../orders/orders.module';
import { OrderSearchController } from './order-search.controller';
import { OrderSearchService } from './order-search.service';

@Module({
  imports: [OrdersModule],
  controllers: [OrderSearchController],
  providers: [OrderSearchService],
})
export class OrderSearchModule {}
