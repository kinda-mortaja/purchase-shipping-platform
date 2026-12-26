
import {
  Body,
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Param,
  Req,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';

import { OrdersService } from './orders.service';

import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { UpdateOrderItemDto } from './dto/update-order-item.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { AssignOrderDto } from './dto/assign-order.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import { UserRole } from '../users/entities/user.entity';

@Controller('orders')
@UseGuards(JwtAuthGuard)
export class OrdersController {
  constructor(
    private readonly ordersService: OrdersService,
  ) {}

  // Create a new order
  @Post()
  createOrder(
    @Body() createOrderDto: CreateOrderDto,
    @Req() req: any,
  ) {
    return this.ordersService.createOrder(
      req.user.id,
      createOrderDto,
    );
  }

  // Get all orders according to user role
  @Get()
  findAll(@Req() req: any) {
    return this.ordersService.findAll(req.user);
  }

  // Get one order
  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: any,
  ) {
    return this.ordersService.findOne(id, req.user);
  }

  // Update order details
  @Patch(':id')
  updateOrder(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateOrderDto: UpdateOrderDto,
    @Req() req: any,
  ) {
    return this.ordersService.updateOrder(
      id,
      updateOrderDto,
      req.user,
    );
  }

  // Update a specific order item
  @Patch(':orderId/items/:itemId')
  updateOrderItem(
    @Param('orderId', ParseIntPipe) orderId: number,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Body() updateOrderItemDto: UpdateOrderItemDto,
    @Req() req: any,
  ) {
    return this.ordersService.updateOrderItem(
      orderId,
      itemId,
      updateOrderItemDto,
      req.user,
    );
  }

  // Delete a specific order item
  @Delete(':orderId/items/:itemId')
  deleteOrderItem(
    @Param('orderId', ParseIntPipe) orderId: number,
    @Param('itemId', ParseIntPipe) itemId: number,
    @Req() req: any,
  ) {
    return this.ordersService.deleteOrderItem(
      orderId,
      itemId,
      req.user,
    );
  }

  // Assign order to an agent (Admin only)
  @Post(':id/assign')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  assignOrder(
    @Param('id', ParseIntPipe) id: number,
    @Body() assignOrderDto: AssignOrderDto,
    @Req() req: any,
  ) {
    return this.ordersService.assignOrder(
      id,
      assignOrderDto.agentId,
      req.user,
    );
  }

  // Update order status (Admin or assigned Agent)
  @Patch(':id/status')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.AGENT)
  updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateOrderStatusDto: UpdateOrderStatusDto,
    @Req() req: any,
  ) {
    return this.ordersService.updateStatus(
      id,
      updateOrderStatusDto.status,
      req.user,
    );
  }
}
