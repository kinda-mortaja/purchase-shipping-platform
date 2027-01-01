import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UpsertItemNoteDto } from './dto/upsert-item-note.dto';
import { ItemNotesService } from './item-notes.service';

@UseGuards(JwtAuthGuard)
@Controller('item-notes')
export class ItemNotesController {
  constructor(private readonly itemNotesService: ItemNotesService) {}

  @Get(':orderItemId')
  getForOrderItem(
    @Param('orderItemId', ParseIntPipe) orderItemId: number,
    @Req() req: any,
  ) {
    return this.itemNotesService.getForOrderItem(orderItemId, req.user);
  }

  @Put(':orderItemId')
  upsertForOrderItem(
    @Param('orderItemId', ParseIntPipe) orderItemId: number,
    @Body() dto: UpsertItemNoteDto,
    @Req() req: any,
  ) {
    return this.itemNotesService.upsertForOrderItem(orderItemId, dto, req.user);
  }
}
