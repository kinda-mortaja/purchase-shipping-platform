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

import { JwtAuthGuard } from '../auth/guards/jwt-auth/jwt-auth.guard';
import { SaveItemNoteDto } from './dto/save-item-note.dto/save-item-note.dto';
import { ItemNotesService } from './item-notes.service';

@UseGuards(JwtAuthGuard)
@Controller('item-notes')
export class ItemNotesController {
  constructor(private readonly itemNotesService: ItemNotesService) {}

  @Get('orders/:orderId')
  findByOrder(
    @Param('orderId', ParseIntPipe) orderId: number,
    @Req() req: any,
  ) {
    return this.itemNotesService.findByOrder(orderId, req.user);
  }

  @Put(':orderItemId')
  save(
    @Param('orderItemId', ParseIntPipe) orderItemId: number,
    @Body() saveItemNoteDto: SaveItemNoteDto,
    @Req() req: any,
  ) {
    return this.itemNotesService.save(orderItemId, saveItemNoteDto, req.user);
  }
}
