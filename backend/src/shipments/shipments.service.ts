import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';

import {
  CLOUD_NOTIFICATION_SENDER,
  type CloudNotificationSender,
} from '../cloud-notifications/interfaces/cloud-notification-sender.interface';
import { AuthUser } from '../common/auth-user';
import { NotificationsService } from '../notifications/notifications.service';
import { OrderItem } from '../orders/entities/order-item.entity';
import { Order, OrderStatus } from '../orders/entities/order.entity';
import { UserRole } from '../users/entities/user.entity';
import { CreateShipmentDto } from './dto/create-shipment.dto';
import { UpdateShipmentDto } from './dto/update-shipment.dto';
import { ShipmentItem } from './entities/shipment-item.entity';
import { Shipment, ShipmentStatus } from './entities/shipment.entity';

const NOTIFY_SHIPMENT_STATUSES = new Set<ShipmentStatus>([
  ShipmentStatus.SHIPPED,
  ShipmentStatus.IN_TRANSIT,
  ShipmentStatus.CUSTOMS,
  ShipmentStatus.DELIVERED,
  ShipmentStatus.DELAYED,
]);

@Injectable()
export class ShipmentsService {
  private readonly logger = new Logger(ShipmentsService.name);

  constructor(
    @InjectRepository(Shipment)
    private readonly shipmentRepository: Repository<Shipment>,

    @InjectRepository(ShipmentItem)
    private readonly shipmentItemRepository: Repository<ShipmentItem>,

    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,

    @Optional()
    private readonly notificationsService?: NotificationsService,

    @Optional()
    @Inject(CLOUD_NOTIFICATION_SENDER)
    private readonly cloudNotificationSender?: CloudNotificationSender,
  ) {}

  async findAll(user: AuthUser) {
    const qb = this.shipmentRepository
      .createQueryBuilder('shipment')
      .leftJoin(ShipmentItem, 'si', 'si.shipmentId = shipment.id')
      .select('shipment.id', 'id')
      .addSelect('shipment.shipmentNumber', 'shipmentNumber')
      .addSelect('shipment.trackingNumber', 'trackingNumber')
      .addSelect('shipment.carrier', 'carrier')
      .addSelect('shipment.status', 'status')
      .addSelect('shipment.shippingCost', 'shippingCost')
      .addSelect('shipment.currency', 'currency')
      .addSelect('shipment.shippedAt', 'shippedAt')
      .addSelect('shipment.estimatedArrival', 'estimatedArrival')
      .addSelect('shipment.deliveredAt', 'deliveredAt')
      .addSelect('shipment.notes', 'notes')
      .addSelect('shipment.createdAt', 'createdAt')
      .addSelect('COUNT(DISTINCT si.id)', 'itemLinesCount')
      .addSelect('COALESCE(SUM(si.quantity), 0)', 'totalPieces')
      .groupBy('shipment.id')
      .orderBy('shipment.createdAt', 'DESC');

    if (user.role !== UserRole.ADMIN) {
      const ownShipmentsSubQuery = this.shipmentItemRepository
        .createQueryBuilder('csi')
        .innerJoin('csi.orderItem', 'coi')
        .innerJoin('coi.order', 'co')
        .select('csi.shipmentId')
        .where(
          user.role === UserRole.AGENT
            ? 'co.agentId = :userId'
            : 'co.customerId = :userId',
        )
        .getQuery();

      qb.where(
        `(shipment.status = :openStatus OR shipment.id IN (${ownShipmentsSubQuery}))`,
        {
          openStatus: ShipmentStatus.PREPARING,
          userId: user.id,
        },
      );
    }

    const rows = await qb.getRawMany();

    return rows.map((row) => ({
      ...row,
      shippingCost: Number(row.shippingCost ?? 0),
      itemLinesCount: Number(row.itemLinesCount ?? 0),
      totalPieces: Number(row.totalPieces ?? 0),
    }));
  }

  async findOne(id: number, user: AuthUser) {
    const shipment = await this.shipmentRepository.findOne({ where: { id } });

    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }

    const shipmentItems = await this.shipmentItemRepository.find({
      where: { shipment: { id } },
      relations: {
        orderItem: {
          order: {
            customer: true,
            agent: true,
          },
        },
      },
      order: { createdAt: 'ASC' },
    });

    if (user.role !== UserRole.ADMIN) {
      const ownItems = shipmentItems.filter(({ orderItem: { order } }) =>
        user.role === UserRole.AGENT
          ? order.agent?.id === user.id
          : order.customer.id === user.id,
      );

      if (
        shipment.status !== ShipmentStatus.PREPARING &&
        ownItems.length === 0
      ) {
        throw new ForbiddenException('You are not allowed to access this shipment');
      }

      return {
        ...this.serializeShipment(shipment),
        items: ownItems.map((entry) => this.mapShipmentItem(entry)),
      };
    }

    return {
      ...this.serializeShipment(shipment),
      items: shipmentItems.map((entry) => this.mapShipmentItem(entry)),
    };
  }

  async create(dto: CreateShipmentDto, user: AuthUser) {
    if (user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only admin can create shipments');
    }

    const shipmentNumber =
      dto.shipmentNumber?.trim() || `SHP-${Date.now().toString().slice(-6)}`;

    const existing = await this.shipmentRepository.findOne({
      where: { shipmentNumber },
    });

    if (existing) {
      throw new ConflictException(
        `Shipment number ${shipmentNumber} already exists`,
      );
    }

    const shipment = this.shipmentRepository.create({
      shipmentNumber,
      trackingNumber: dto.trackingNumber ?? null,
      carrier: dto.carrier ?? null,
      status: dto.status ?? ShipmentStatus.PREPARING,
      shippingCost: dto.shippingCost ?? 0,
      currency: dto.currency ?? 'USD',
      shippedAt: dto.shippedAt ? new Date(dto.shippedAt) : null,
      estimatedArrival: dto.estimatedArrival
        ? new Date(dto.estimatedArrival)
        : null,
      deliveredAt: dto.deliveredAt ? new Date(dto.deliveredAt) : null,
      notes: dto.notes ?? null,
    });

    const saved = await this.shipmentRepository.save(shipment);
    return this.serializeShipment(saved);
  }

  async update(id: number, dto: UpdateShipmentDto, user: AuthUser) {
    if (user.role === UserRole.CUSTOMER) {
      throw new ForbiddenException('Customers cannot update shipments');
    }

    const shipment = await this.shipmentRepository.findOne({ where: { id } });

    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }

    if (user.role === UserRole.AGENT) {
      const ownItemsCount = await this.shipmentItemRepository.count({
        where: {
          shipment: { id },
          orderItem: { order: { agent: { id: user.id } } },
        },
      });

      if (ownItemsCount === 0) {
        throw new ForbiddenException(
          'You can only update shipments that hold orders assigned to you',
        );
      }
    }

    if (
      user.role !== UserRole.ADMIN &&
      (dto.shippingCost !== undefined || dto.currency !== undefined)
    ) {
      throw new ForbiddenException(
        'Only admin can change shipment cost or currency',
      );
    }

    const previousStatus = shipment.status;

    if (dto.trackingNumber !== undefined) shipment.trackingNumber = dto.trackingNumber;
    if (dto.carrier !== undefined) shipment.carrier = dto.carrier;
    if (dto.status !== undefined) shipment.status = dto.status;
    if (dto.shippingCost !== undefined) shipment.shippingCost = dto.shippingCost;
    if (dto.currency !== undefined) shipment.currency = dto.currency;
    if (dto.shippedAt !== undefined) {
      shipment.shippedAt = dto.shippedAt ? new Date(dto.shippedAt) : null;
    }
    if (dto.estimatedArrival !== undefined) {
      shipment.estimatedArrival = dto.estimatedArrival
        ? new Date(dto.estimatedArrival)
        : null;
    }
    if (dto.deliveredAt !== undefined) {
      shipment.deliveredAt = dto.deliveredAt ? new Date(dto.deliveredAt) : null;
    }
    if (dto.notes !== undefined) shipment.notes = dto.notes;

    const saved = await this.shipmentRepository.save(shipment);

    if (
      dto.status &&
      dto.status !== previousStatus &&
      NOTIFY_SHIPMENT_STATUSES.has(dto.status)
    ) {
      await this.notifyLinkedCustomers(saved);
    }

    return this.serializeShipment(saved);
  }

  async remove(id: number, user: AuthUser) {
    if (user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only admin can delete shipments');
    }

    const shipment = await this.shipmentRepository.findOne({ where: { id } });
    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }

    const linkedCount = await this.shipmentItemRepository.count({
      where: { shipment: { id } },
    });

    if (linkedCount > 0) {
      throw new ConflictException(
        'Remove linked order items before deleting this shipment',
      );
    }

    await this.shipmentRepository.remove(shipment);
    return { message: 'Shipment deleted successfully' };
  }

  async assignOrders(shipmentId: number, orderIds: number[], user: AuthUser) {
    if (user.role === UserRole.CUSTOMER) {
      throw new ForbiddenException('Customers cannot assign orders to shipments');
    }

    const shipment = await this.shipmentRepository.findOne({
      where: { id: shipmentId },
    });

    if (!shipment) {
      throw new NotFoundException('Shipment not found');
    }

    if (
      shipment.status === ShipmentStatus.CANCELLED ||
      shipment.status === ShipmentStatus.DELIVERED
    ) {
      throw new BadRequestException(
        'Cannot assign orders to a delivered or cancelled shipment',
      );
    }

    const orders = await this.orderRepository.find({
      where: { id: In(orderIds) },
      relations: { items: true, customer: true, agent: true },
    });

    if (orders.length !== orderIds.length) {
      throw new NotFoundException('Some selected orders were not found');
    }

    if (
      user.role === UserRole.AGENT &&
      orders.some((order) => order.agent?.id !== user.id)
    ) {
      throw new ForbiddenException('You can only add orders assigned to you');
    }

    const cancelled = orders.filter(
      (order) => order.status === OrderStatus.CANCELLED,
    );
    if (cancelled.length > 0) {
      throw new BadRequestException(
        `Cancelled orders cannot be added to a shipment: ${cancelled.map((o) => o.orderNumber).join(', ')}`,
      );
    }

    const allOrderItemIds = orders.flatMap((order) =>
      order.items.map((item) => item.id),
    );
    if (allOrderItemIds.length === 0) {
      throw new BadRequestException('Selected orders contain no items');
    }

    const toCreate = await this.shipmentItemRepository.manager.transaction(
      async (manager) => {
        await manager.find(OrderItem, {
          where: { id: In(allOrderItemIds) },
          lock: { mode: 'pessimistic_write' },
        });

        const activeLinks = await manager.find(ShipmentItem, {
          where: {
            orderItem: { id: In(allOrderItemIds) },
            shipment: { status: Not(ShipmentStatus.CANCELLED) },
          },
          relations: { shipment: true, orderItem: { order: true } },
        });

        const shippedElsewhere = new Set(
          activeLinks
            .filter((link) => link.shipment.id !== shipmentId)
            .map((link) => link.orderItem.order.orderNumber),
        );
        if (shippedElsewhere.size > 0) {
          throw new BadRequestException(
            `These orders are already in another shipment: ${[...shippedElsewhere].join(', ')}`,
          );
        }

        const alreadyLinkedIds = new Set(
          activeLinks.map((link) => link.orderItem.id),
        );
        const newItems = orders.flatMap((order) =>
          order.items
            .filter((item) => !alreadyLinkedIds.has(item.id))
            .map((item) =>
              this.shipmentItemRepository.create({
                shipment,
                orderItem: item,
                quantity: item.quantity,
              }),
            ),
        );

        if (newItems.length > 0) {
          await manager.save(newItems);
        }

        return newItems;
      },
    );

    if (this.notificationsService && toCreate.length > 0) {
      try {
        await this.notificationsService.createMany(
          orders.map((order) => ({
            userId: order.customer.id,
            orderId: order.id,
            title: 'Order added to shipment',
            message: `Order ${order.orderNumber} has been assigned to shipment ${shipment.shipmentNumber}.`,
          })),
        );
      } catch (error) {
        this.logger.error('Could not save shipment assignment notifications', error);
      }
    }

    return {
      message: 'Orders assigned to shipment successfully',
      shipmentNumber: shipment.shipmentNumber,
      addedItems: toCreate.length,
      skippedItems: allOrderItemIds.length - toCreate.length,
    };
  }

  async removeItem(shipmentId: number, shipmentItemId: number, user: AuthUser) {
    if (user.role === UserRole.CUSTOMER) {
      throw new ForbiddenException('Customers cannot remove items from shipments');
    }

    const link = await this.shipmentItemRepository.findOne({
      where: {
        id: shipmentItemId,
        shipment: { id: shipmentId },
      },
      relations: { orderItem: { order: { agent: true } } },
    });

    if (!link) {
      throw new NotFoundException('Shipment item not found');
    }

    if (
      user.role === UserRole.AGENT &&
      link.orderItem.order.agent?.id !== user.id
    ) {
      throw new ForbiddenException(
        'You can only remove orders assigned to you',
      );
    }

    await this.shipmentItemRepository.remove(link);
    return { message: 'Item removed from shipment' };
  }

  private serializeShipment(shipment: Shipment) {
    return {
      id: shipment.id,
      shipmentNumber: shipment.shipmentNumber,
      trackingNumber: shipment.trackingNumber,
      carrier: shipment.carrier,
      status: shipment.status,
      shippingCost: Number(shipment.shippingCost ?? 0),
      currency: shipment.currency,
      shippedAt: shipment.shippedAt,
      estimatedArrival: shipment.estimatedArrival,
      deliveredAt: shipment.deliveredAt,
      notes: shipment.notes,
      createdAt: shipment.createdAt,
      updatedAt: shipment.updatedAt,
    };
  }

  private mapShipmentItem(entry: ShipmentItem) {
    return {
      id: entry.id,
      quantity: entry.quantity,
      orderItemId: entry.orderItem.id,
      productName: entry.orderItem.productName,
      unitPrice: entry.orderItem.unitPrice !== null ? Number(entry.orderItem.unitPrice) : null,
      currency: entry.orderItem.currency,
      orderId: entry.orderItem.order.id,
      orderNumber: entry.orderItem.order.orderNumber,
      customerName: entry.orderItem.order.customer.fullName,
    };
  }

  private async notifyLinkedCustomers(shipment: Shipment) {
    const items = await this.shipmentItemRepository.find({
      where: { shipment: { id: shipment.id } },
      relations: {
        orderItem: {
          order: {
            customer: true,
          },
        },
      },
    });

    const uniqueOrders = new Map<number, Order>();
    for (const item of items) {
      uniqueOrders.set(item.orderItem.order.id, item.orderItem.order);
    }

    if (uniqueOrders.size === 0) {
      return;
    }

    const readableStatus = shipment.status.replaceAll('_', ' ');
    const orderList = [...uniqueOrders.values()];

    if (this.notificationsService) {
      try {
        await this.notificationsService.createMany(
          orderList.map((order) => ({
            userId: order.customer.id,
            orderId: order.id,
            title: `Shipment ${shipment.shipmentNumber} updated`,
            message: `Shipment ${shipment.shipmentNumber} for order ${order.orderNumber} is now ${readableStatus}.`,
          })),
        );
      } catch (error) {
        this.logger.error('Could not save shipment status notifications', error);
      }
    }

    if (this.cloudNotificationSender) {
      try {
        await this.cloudNotificationSender.sendOrderStatusNotifications(
          orderList.map((order) => ({
            orderNumber: `${order.orderNumber} (${shipment.shipmentNumber})`,
            status: shipment.status,
            customerEmail: order.customer.email,
            customerName: order.customer.fullName,
            note: shipment.carrier
              ? `Carrier: ${shipment.carrier}${shipment.trackingNumber ? ` · Tracking: ${shipment.trackingNumber}` : ''}`
              : undefined,
          })),
        );
      } catch (error) {
        this.logger.error('Could not dispatch cloud shipment notifications', error);
      }
    }
  }
}
