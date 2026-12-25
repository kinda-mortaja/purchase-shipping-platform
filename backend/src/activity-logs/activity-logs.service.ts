import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { AuthUser } from '../common/auth-user';
import { PaginationDto } from '../common/dto/pagination.dto/pagination.dto';
import { UserRole } from '../users/entities/user.entity';
import { ActivityLog } from './schemas/activity-log.schema';

@Injectable()
export class ActivityLogsService {
  constructor(
    @InjectModel(ActivityLog.name)
    private readonly activityLogModel: Model<ActivityLog>,
  ) {}

  async create(user: AuthUser, action: string, message: string) {
    await this.activityLogModel.create({
      userId: user.id,
      userEmail: user.email,
      action,
      message,
    });
  }

  async findAll({ page, limit }: PaginationDto, user: AuthUser) {
    if (user.role === UserRole.CUSTOMER) {
      throw new ForbiddenException('Customers cannot view the activity log');
    }

    const [data, total] = await Promise.all([
      this.activityLogModel
        .find()
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      this.activityLogModel.countDocuments(),
    ]);

    return { data, total, page, limit };
  }
}
