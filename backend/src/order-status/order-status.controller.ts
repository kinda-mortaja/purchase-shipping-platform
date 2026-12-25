import { Body, Controller, Patch, Req, UseGuards } from '@nestjs/common';

import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard';
import { UpdateStatusDto } from './dto/update-status.dto/update-status.dto';
import { OrderStatusService } from './order-status.service';

@UseGuards(JwtAuthGuard)
@Controller('order-status')
export class OrderStatusController {
  constructor(private readonly orderStatusService: OrderStatusService) {}

  @Patch('bulk')
  updateMany(@Body() updateStatusDto: UpdateStatusDto, @Req() req: any) {
    return this.orderStatusService.updateMany(updateStatusDto, req.user);
  }
}
