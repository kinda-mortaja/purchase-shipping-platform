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

import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard';
import { PaginationDto } from '../common/dto/pagination.dto/pagination.dto';
import { CalculateInvoiceDto } from './dto/calculate-invoice.dto/calculate-invoice.dto';
import { InvoicesService } from './invoices.service';

@UseGuards(JwtAuthGuard)
@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Post('calculate')
  @HttpCode(200)
  calculate(@Body() calculateInvoiceDto: CalculateInvoiceDto, @Req() req: any) {
    return this.invoicesService.calculate(calculateInvoiceDto, req.user);
  }

  @Post()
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
