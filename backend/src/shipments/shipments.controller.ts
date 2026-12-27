import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';

import { ShipmentsService } from './shipments.service';

import { CreateShipmentDto } from './dto/create-shipment.dto';
import { UpdateShipmentDto } from './dto/update-shipment.dto';

import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

import { UserRole } from '../users/entities/user.entity';
@Controller('shipments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ShipmentsController {
  constructor(
    private readonly shipmentsService: ShipmentsService,
  ) {}

  // Create shipment
  @Post()
  @Roles(UserRole.ADMIN)
  create(
    @Body() dto: CreateShipmentDto,
    @CurrentUser() user: any,
  ) {
    return this.shipmentsService.create(dto, user);
  }

  // Get all shipments
  @Get()
  @Roles(
    UserRole.ADMIN,
    UserRole.AGENT,
    UserRole.CUSTOMER,
  )
  findAll(@CurrentUser() user: any) {
    return this.shipmentsService.findAll(user);
  }

  // Get one shipment
  @Get(':id')
  @Roles(
    UserRole.ADMIN,
    UserRole.AGENT,
    UserRole.CUSTOMER,
  )
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: any,
  ) {
    return this.shipmentsService.findOne(id, user);
  }

  // Update shipment
  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.AGENT)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateShipmentDto,
    @CurrentUser() user: any,
  ) {
    return this.shipmentsService.update(
      id,
      dto,
      user,
    );
  }

  // Delete shipment
  @Delete(':id')
  @Roles(UserRole.ADMIN)
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: any,
  ) {
    return this.shipmentsService.remove(id, user);
  }
}

