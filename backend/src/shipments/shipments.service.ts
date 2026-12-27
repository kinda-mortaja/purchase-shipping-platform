
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';

import {
  Shipment,
  ShipmentStatus,
} from './entities/shipment.entity';

import { ShipmentItem } from './entities/shipment-item.entity';
import { OrderItem } from '../orders/entities/order-item.entity';
import { UserRole } from '../users/entities/user.entity';

import { CreateShipmentDto } from './dto/create-shipment.dto';
import { UpdateShipmentDto } from './dto/update-shipment.dto';

type CurrentUser = {
  id: number;
  role: UserRole;
};

@Injectable()
export class ShipmentsService {
  constructor(
    @InjectRepository(Shipment)
    private readonly shipmentRepository: Repository<Shipment>,

    @InjectRepository(ShipmentItem)
    private readonly shipmentItemRepository: Repository<ShipmentItem>,

    @InjectRepository(OrderItem)
    private readonly orderItemRepository: Repository<OrderItem>,

    private readonly dataSource: DataSource,
  ) {}

  // ==========================================
  // CREATE SHIPMENT
  // ==========================================

  async create(dto: CreateShipmentDto, user: CurrentUser) {
    if (user.role !== UserRole.ADMIN) {
      throw new ForbiddenException(
        'Only administrators can create shipments',
      );
    }

    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException(
        'A shipment must contain at least one order item',
      );
    }

    const itemIds = dto.items.map(
      (item) => item.orderItemId,
    );

    if (new Set(itemIds).size !== itemIds.length) {
      throw new BadRequestException(
        'Duplicate order items are not allowed',
      );
    }

    return this.dataSource.transaction(async (manager) => {
      const shipmentRepo =
        manager.getRepository(Shipment);

      const shipmentItemRepo =
        manager.getRepository(ShipmentItem);

      const orderItemRepo =
        manager.getRepository(OrderItem);

      const shipmentItems: ShipmentItem[] = [];

      for (const itemDto of dto.items) {
        const orderItem = await orderItemRepo
          .createQueryBuilder('orderItem')
          .leftJoinAndSelect('orderItem.order', 'order')
          .setLock('pessimistic_write')
          .where('orderItem.id = :id', {
            id: itemDto.orderItemId,
          })
          .getOne();

        if (!orderItem) {
          throw new NotFoundException(
            `Order item ${itemDto.orderItemId} not found`,
          );
        }

        if (orderItem.order.status === 'cancelled') {
          throw new BadRequestException(
            `Order item ${itemDto.orderItemId} belongs to a cancelled order`,
          );
        }

        const existingItems = await shipmentItemRepo
          .createQueryBuilder('shipmentItem')
          .innerJoinAndSelect(
            'shipmentItem.shipment',
            'shipment',
          )
          .where('shipmentItem.orderItemId = :orderItemId', {
            orderItemId: orderItem.id,
          })
          .andWhere('shipment.status != :cancelled', {
            cancelled: ShipmentStatus.CANCELLED,
          })
          .getMany();

        const alreadyShipped = existingItems.reduce(
          (total, item) => total + item.quantity,
          0,
        );

        const availableQuantity =
          orderItem.quantity - alreadyShipped;

        if (itemDto.quantity > availableQuantity) {
          throw new BadRequestException(
            `Insufficient quantity for ${orderItem.productName}. Available: ${availableQuantity}`,
          );
        }

        if (itemDto.quantity < 1) {
          throw new BadRequestException(
            'Shipment item quantity must be at least 1',
          );
        }

        const shipmentItem = shipmentItemRepo.create({
          orderItem,
          quantity: itemDto.quantity,
        });

        shipmentItems.push(shipmentItem);
      }

      const shipment = shipmentRepo.create({
        shipmentNumber: `SHP-${Date.now()}-${Math.floor(
          Math.random() * 1000,
        )}`,

        trackingNumber: dto.trackingNumber ?? null,
        carrier: dto.carrier ?? null,
        status: dto.status ?? ShipmentStatus.PREPARING,
        shippingCost: dto.shippingCost ?? 0,
        currency: dto.currency ?? 'USD',

        shippedAt: dto.shippedAt
          ? new Date(dto.shippedAt)
          : null,

        estimatedArrival: dto.estimatedArrival
          ? new Date(dto.estimatedArrival)
          : null,

        deliveredAt: dto.deliveredAt
          ? new Date(dto.deliveredAt)
          : null,

        notes: dto.notes ?? null,
      });

      const savedShipment = await shipmentRepo.save(shipment);

      for (const item of shipmentItems) {
        item.shipment = savedShipment;
      }

      await shipmentItemRepo.save(shipmentItems);

      const savedItems = await shipmentItemRepo
        .createQueryBuilder('shipmentItem')
        .leftJoinAndSelect(
          'shipmentItem.orderItem',
          'orderItem',
        )
        .leftJoinAndSelect(
          'orderItem.order',
          'order',
        )
        .where('shipmentItem.shipmentId = :id', {
          id: savedShipment.id,
        })
        .getMany();

      return {
        ...savedShipment,
        items: savedItems,
      };
    });
  }

  // ==========================================
  // GET ALL SHIPMENTS
  // ==========================================

  async findAll(user: CurrentUser) {
    const query = this.shipmentRepository
      .createQueryBuilder('shipment')
      .orderBy('shipment.createdAt', 'DESC');

    if (user.role === UserRole.CUSTOMER) {
      query
        .innerJoin(
          'shipment_items',
          'shipmentItem',
          'shipmentItem.shipmentId = shipment.id',
        )
        .innerJoin(
          'order_items',
          'orderItem',
          'orderItem.id = shipmentItem.orderItemId',
        )
        .innerJoin(
          'orders',
          'order',
          'order.id = orderItem.orderId',
        )
        .andWhere('order.customerId = :userId', {
          userId: user.id,
        })
        .distinct(true);
    }

    if (user.role === UserRole.AGENT) {
      query
        .innerJoin(
          'shipment_items',
          'shipmentItem',
          'shipmentItem.shipmentId = shipment.id',
        )
        .innerJoin(
          'order_items',
          'orderItem',
          'orderItem.id = shipmentItem.orderItemId',
        )
        .innerJoin(
          'orders',
          'order',
          'order.id = orderItem.orderId',
        )
        .andWhere('order.agentId = :userId', {
          userId: user.id,
        })
        .distinct(true);
    }

    const shipments = await query.getMany();

    const result = [];

    for (const shipment of shipments) {
      const items = await this.getShipmentItems(
        shipment.id,
        user,
      );

      result.push({
        ...shipment,
        items,
      });
    }

    return result;
  }

  // ==========================================
  // GET ONE SHIPMENT
  // ==========================================

  async findOne(id: number, user: CurrentUser) {
    const shipment = await this.shipmentRepository.findOne({
      where: { id },
    });

    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }

    await this.checkShipmentAccess(id, user);

    const items = await this.getShipmentItems(id, user);

    return {
      ...shipment,
      items,
    };
  }

  // ==========================================
  // UPDATE SHIPMENT
  // ==========================================

  async update(
    id: number,
    dto: UpdateShipmentDto,
    user: CurrentUser,
  ) {
    if (
      user.role !== UserRole.ADMIN &&
      user.role !== UserRole.AGENT
    ) {
      throw new ForbiddenException(
        'You are not allowed to update shipments',
      );
    }

    const shipment = await this.shipmentRepository.findOne({
      where: { id },
    });

    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }

    await this.checkShipmentAccess(id, user);

    // Agents cannot update shipping cost or currency.
    if (user.role === UserRole.AGENT) {
      const adminOnlyFields: (keyof UpdateShipmentDto)[] = [
        'shippingCost',
        'currency',
      ];

      const forbiddenFields = adminOnlyFields.filter(
        (field) => dto[field] !== undefined,
      );

      if (forbiddenFields.length > 0) {
        throw new ForbiddenException(
          'Agents can only update shipment tracking information and status',
        );
      }
    }

    if (dto.trackingNumber !== undefined) {
      shipment.trackingNumber = dto.trackingNumber;
    }

    if (dto.carrier !== undefined) {
      shipment.carrier = dto.carrier;
    }

    if (dto.status !== undefined) {
      shipment.status = dto.status;
    }

    if (dto.shippingCost !== undefined) {
      shipment.shippingCost = dto.shippingCost;
    }

    if (dto.currency !== undefined) {
      shipment.currency = dto.currency;
    }

    if (dto.shippedAt !== undefined) {
      shipment.shippedAt = new Date(dto.shippedAt);
    }

    if (dto.estimatedArrival !== undefined) {
      shipment.estimatedArrival = new Date(
        dto.estimatedArrival,
      );
    }

    if (dto.deliveredAt !== undefined) {
      shipment.deliveredAt = new Date(dto.deliveredAt);
    }

    if (dto.notes !== undefined) {
      shipment.notes = dto.notes;
    }

    await this.shipmentRepository.save(shipment);

    return this.findOne(id, user);
  }

  // ==========================================
  // DELETE SHIPMENT
  // ==========================================

  async remove(id: number, user: CurrentUser) {
    if (user.role !== UserRole.ADMIN) {
      throw new ForbiddenException(
        'Only administrators can delete shipments',
      );
    }

    const shipment = await this.shipmentRepository.findOne({
      where: { id },
    });

    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }

    await this.shipmentRepository.remove(shipment);

    return {
      message: 'Shipment deleted successfully',
    };
  }

  // ==========================================
  // CHECK SHIPMENT ACCESS
  // ==========================================

  private async checkShipmentAccess(
    shipmentId: number,
    user: CurrentUser,
  ) {
    if (user.role === UserRole.ADMIN) {
      return true;
    }

    if (
      user.role !== UserRole.CUSTOMER &&
      user.role !== UserRole.AGENT
    ) {
      throw new ForbiddenException(
        'You are not allowed to access this shipment',
      );
    }

    const query = this.shipmentItemRepository
      .createQueryBuilder('shipmentItem')
      .innerJoin(
        'shipmentItem.orderItem',
        'orderItem',
      )
      .innerJoin(
        'orderItem.order',
        'order',
      )
      .where('shipmentItem.shipmentId = :shipmentId', {
        shipmentId,
      });

    if (user.role === UserRole.CUSTOMER) {
      query.andWhere('order.customerId = :userId', {
        userId: user.id,
      });
    }

    if (user.role === UserRole.AGENT) {
      query.andWhere('order.agentId = :userId', {
        userId: user.id,
      });
    }

    const count = await query.getCount();

    if (count === 0) {
      throw new ForbiddenException(
        'You cannot access this shipment',
      );
    }

    return true;
  }

  // ==========================================
  // GET SHIPMENT ITEMS
  // ==========================================

  private async getShipmentItems(
    shipmentId: number,
    user: CurrentUser,
  ) {
    const query = this.shipmentItemRepository
      .createQueryBuilder('shipmentItem')
      .leftJoinAndSelect(
        'shipmentItem.orderItem',
        'orderItem',
      )
      .leftJoinAndSelect(
        'orderItem.order',
        'order',
      )
      .where('shipmentItem.shipmentId = :shipmentId', {
        shipmentId,
      });

    if (user.role === UserRole.CUSTOMER) {
      query.andWhere('order.customerId = :userId', {
        userId: user.id,
      });
    }

    if (user.role === UserRole.AGENT) {
      query.andWhere('order.agentId = :userId', {
        userId: user.id,
      });
    }

    return query.getMany();
  }
}
