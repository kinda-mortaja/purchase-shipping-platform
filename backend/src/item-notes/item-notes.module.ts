import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { ItemNote, ItemNoteSchema } from './schemas/item-note.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ItemNote.name, schema: ItemNoteSchema },
    ]),
  ],
  exports: [MongooseModule],
})
export class ItemNotesModule {}
