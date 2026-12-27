import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PaginationDto } from '../common/dto/pagination.dto/pagination.dto';
import { UserRole } from '../users/entities/user.entity';
import { CalculateInvoiceDto } from './dto/calculate-invoice.dto/calculate-invoice.dto';
import { InvoicesService } from './invoices.service';

@Controller('invoices')
@UseGuards(JwtAuthGuard)
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Post('calculate')
  @HttpCode(200)
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.AGENT)
  calculate(@Body() calculateInvoiceDto: CalculateInvoiceDto, @Req() req: any) {
    return this.invoicesService.calculate(calculateInvoiceDto, req.user);
  }

  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.AGENT)
  save(@Body() calculateInvoiceDto: CalculateInvoiceDto, @Req() req: any) {
    return this.invoicesService.save(calculateInvoiceDto, req.user);
  }

  @Get()
  findAll(@Query() query: PaginationDto, @Req() req: any) {
    return this.invoicesService.findAll(query, req.user);
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number, @Req() req: any) {
    return this.invoicesService.findOne(id, req.user);
  }
}
