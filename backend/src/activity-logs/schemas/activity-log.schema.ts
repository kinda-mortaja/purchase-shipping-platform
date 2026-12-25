import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({
  collection: 'activity_logs',
  timestamps: { createdAt: true, updatedAt: false },
})
export class ActivityLog {
  @Prop({ required: true })
  userId: number;

  @Prop({ required: true })
  userEmail: string;

  @Prop({ required: true })
  action: string;

  @Prop({ required: true })
  message: string;

  createdAt: Date;
}

export const ActivityLogSchema = SchemaFactory.createForClass(ActivityLog);

ActivityLogSchema.index({ createdAt: -1 });
