import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ timestamps: true })
export class Preference {
  @Prop({ required: true, unique: true })
  userId: number;

  @Prop({ enum: ['USD', 'ILS'], default: 'USD' })
  currency: string;

  @Prop({ enum: ['ar', 'en'], default: 'ar' })
  language: string;

  @Prop({ default: false })
  compactTables: boolean;
}

export const PreferenceSchema = SchemaFactory.createForClass(Preference);
