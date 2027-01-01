import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { InjectRepository } from '@nestjs/typeorm';
import { Model } from 'mongoose';
import { Repository } from 'typeorm';

import { AuthUser } from '../common/auth-user';
import { OrderItem } from '../orders/entities/order-item.entity';
import { OrderStatus } from '../orders/entities/order.entity';
import { UserRole } from '../users/entities/user.entity';
import { UpsertItemNoteDto } from './dto/upsert-item-note.dto';
import { ItemNote } from './schemas/item-note.schema';

@Injectable()
export class ItemNotesService {
  constructor(
    @InjectModel(ItemNote.name)
    private readonly itemNoteModel: Model<ItemNote>,

    @InjectRepository(OrderItem)
    private readonly orderItemRepository: Repository<OrderItem>,
  ) {}

  async getForOrderItem(orderItemId: number, user: AuthUser) {
    await this.findAccessibleItem(orderItemId, user, false);

    const existing = await this.itemNoteModel.findOne({ orderItemId }).lean();
    if (!existing) {
      return {
        orderItemId,
        alternatives: [],
        notes: '',
      };
    }

    return {
      orderItemId: existing.orderItemId,
      alternatives: existing.alternatives ?? [],
      notes: existing.notes ?? '',
    };
  }

  async upsertForOrderItem(
    orderItemId: number,
    dto: UpsertItemNoteDto,
    user: AuthUser,
  ) {
    await this.findAccessibleItem(orderItemId, user, true);

    const updateFields: Record<string, unknown> = {};
    if (dto.alternatives !== undefined) {
      updateFields.alternatives = dto.alternatives;
    }
    if (dto.notes !== undefined) {
      updateFields.notes = dto.notes;
    }

    const saved = await this.itemNoteModel
      .findOneAndUpdate(
        { orderItemId },
        {
          $set: updateFields,
          $setOnInsert: { orderItemId },
        },
        {
          upsert: true,
          returnDocument: 'after',
          setDefaultsOnInsert: true,
        },
      )
      .lean();

    return {
      orderItemId: saved?.orderItemId ?? orderItemId,
      alternatives: saved?.alternatives ?? [],
      notes: saved?.notes ?? '',
    };
  }

  private async findAccessibleItem(
    orderItemId: number,
    user: AuthUser,
    forWrite: boolean,
  ) {
    const item = await this.orderItemRepository.findOne({
      where: { id: orderItemId },
      relations: {
        order: {
          customer: true,
          agent: true,
        },
      },
    });

    if (!item) {
      throw new NotFoundException('Order item not found');
    }

    if (user.role === UserRole.CUSTOMER) {
      if (item.order.customer.id !== user.id) {
        throw new ForbiddenException('You are not allowed to access this item');
      }

      if (forWrite && item.order.status !== OrderStatus.PENDING) {
        throw new BadRequestException(
          'Customers can only edit alternatives on pending orders',
        );
      }
    }

    if (
      user.role === UserRole.AGENT &&
      item.order.agent &&
      item.order.agent.id !== user.id
    ) {
      throw new ForbiddenException(
        'You are not allowed to access items of unassigned orders',
      );
    }

    return item;
  }
}
