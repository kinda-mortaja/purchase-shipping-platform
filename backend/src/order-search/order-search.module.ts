import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Order } from '../orders/entities/order.entity';
import { OrderSearchController } from './order-search.controller';
import { OrderSearchService } from './order-search.service';

@Module({
  imports: [TypeOrmModule.forFeature([Order])],
  controllers: [OrderSearchController],
  providers: [OrderSearchService],
})
export class OrderSearchModule {}
