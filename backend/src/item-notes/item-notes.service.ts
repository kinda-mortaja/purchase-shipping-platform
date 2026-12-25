import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { InjectRepository } from '@nestjs/typeorm';
import { Model } from 'mongoose';
import { Repository } from 'typeorm';

import { AuthUser } from '../common/auth-user';
import { OrderItem } from '../orders/entities/order-item.entity';
import { Order } from '../orders/entities/order.entity';
import { UserRole } from '../users/entities/user.entity';
import { SaveItemNoteDto } from './dto/save-item-note.dto/save-item-note.dto';
import { ItemNote } from './schemas/item-note.schema';

@Injectable()
export class ItemNotesService {
  constructor(
    @InjectModel(ItemNote.name)
    private readonly itemNoteModel: Model<ItemNote>,

    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,

    @InjectRepository(OrderItem)
    private readonly orderItemRepository: Repository<OrderItem>,
  ) {}

  async findByOrder(orderId: number, user: AuthUser) {
    const order = await this.orderRepository.findOne({
      where: { id: orderId, ...this.ownedBy(user) },
      relations: { items: true },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    const itemNotes = await this.itemNoteModel.find({
      orderItemId: { $in: order.items.map((item) => item.id) },
    });

    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      items: order.items.map((item) => {
        const saved = itemNotes.find((note) => note.orderItemId === item.id);

        return {
          orderItemId: item.id,
          productName: item.productName,
          quantity: item.quantity,
          alternatives: saved?.alternatives ?? [],
          notes: saved?.notes ?? '',
        };
      }),
    };
  }

  async save(
    orderItemId: number,
    saveItemNoteDto: SaveItemNoteDto,
    user: AuthUser,
  ) {
    const item = await this.orderItemRepository.findOne({
      where: { id: orderItemId, order: this.ownedBy(user) },
    });

    if (!item) {
      throw new NotFoundException('Order item not found');
    }

    await this.itemNoteModel.updateOne(
      { orderItemId },
      { $set: saveItemNoteDto },
      { upsert: true },
    );

    return { message: 'Notes saved successfully' };
  }

  private ownedBy(user: AuthUser) {
    return user.role === UserRole.CUSTOMER ? { customer: { id: user.id } } : {};
  }
}
