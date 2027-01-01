import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { OrdersModule } from '../orders/orders.module';
import { ItemNotesController } from './item-notes.controller';
import { ItemNotesService } from './item-notes.service';
import { ItemNote, ItemNoteSchema } from './schemas/item-note.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ItemNote.name, schema: ItemNoteSchema },
    ]),
    OrdersModule,
  ],
  controllers: [ItemNotesController],
  providers: [ItemNotesService],
  exports: [MongooseModule, ItemNotesService],
})
export class ItemNotesModule {}
