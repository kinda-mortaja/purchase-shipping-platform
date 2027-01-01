import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UserRole } from '../users/entities/user.entity';
import { BulkAssignOrdersDto } from './dto/bulk-assign-orders.dto';
import { CreateShipmentDto } from './dto/create-shipment.dto';
import { UpdateShipmentDto } from './dto/update-shipment.dto';
import { ShipmentsService } from './shipments.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('shipments')
export class ShipmentsController {
  constructor(private readonly shipmentsService: ShipmentsService) {}

  @Get()
  findAll(@Req() req: any) {
    return this.shipmentsService.findAll(req.user);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.shipmentsService.findOne(id, req.user);
  }

  @Post()
  @Roles(UserRole.ADMIN)
  create(@Body() createShipmentDto: CreateShipmentDto, @Req() req: any) {
    return this.shipmentsService.create(createShipmentDto, req.user);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.AGENT)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateShipmentDto: UpdateShipmentDto,
    @Req() req: any,
  ) {
    return this.shipmentsService.update(id, updateShipmentDto, req.user);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.shipmentsService.remove(id, req.user);
  }

  @Post(':id/orders/bulk')
  @Roles(UserRole.ADMIN, UserRole.AGENT)
  assignOrders(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: BulkAssignOrdersDto,
    @Req() req: any,
  ) {
    return this.shipmentsService.assignOrders(id, dto.orderIds, req.user);
  }

  @Delete(':id/items/:shipmentItemId')
  @Roles(UserRole.ADMIN, UserRole.AGENT)
  removeItem(
    @Param('id', ParseIntPipe) id: number,
    @Param('shipmentItemId', ParseIntPipe) shipmentItemId: number,
    @Req() req: any,
  ) {
    return this.shipmentsService.removeItem(id, shipmentItemId, req.user);
  }
}
