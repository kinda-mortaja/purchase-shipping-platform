import { Body, Controller, Patch, Req, UseGuards } from '@nestjs/common';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../users/entities/user.entity';
import { UpdateStatusDto } from './dto/update-status.dto/update-status.dto';
import { OrderStatusService } from './order-status.service';

@Controller('order-status')
@UseGuards(JwtAuthGuard)
export class OrderStatusController {
  constructor(private readonly orderStatusService: OrderStatusService) {}

  @Patch('bulk')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.AGENT)
  updateMany(@Body() updateStatusDto: UpdateStatusDto, @Req() req: any) {
    return this.orderStatusService.updateMany(updateStatusDto, req.user);
  }
}
