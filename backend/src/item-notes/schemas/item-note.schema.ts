import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ _id: false })
export class Alternative {
  @Prop()
  size?: string;

  @Prop()
  color?: string;

  @Prop()
  note?: string;
}

@Schema({ collection: 'item_notes', timestamps: true })
export class ItemNote {
  @Prop({ required: true, unique: true })
  orderItemId: number;

  @Prop({ type: [SchemaFactory.createForClass(Alternative)] })
  alternatives: Alternative[];

  @Prop({ default: '' })
  notes: string;
}

export const ItemNoteSchema = SchemaFactory.createForClass(ItemNote);
