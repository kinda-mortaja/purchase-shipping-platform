import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';

import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard';
import { SearchOrdersDto } from './dto/search-orders.dto/search-orders.dto';
import { OrderSearchService } from './order-search.service';

@UseGuards(JwtAuthGuard)
@Controller('order-search')
export class OrderSearchController {
  constructor(private readonly orderSearchService: OrderSearchService) {}

  @Get()
  search(@Query() query: SearchOrdersDto, @Req() req: any) {
    return this.orderSearchService.search(query, req.user);
  }
}
