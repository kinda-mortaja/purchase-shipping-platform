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
import { Repository } from 'typeorm';

import {
  CLOUD_NOTIFICATION_SENDER,
  type CloudNotificationSender,
} from '../cloud-notifications/interfaces/cloud-notification-sender.interface';
import { Invoice } from '../invoices/entities/invoice.entity';
import { ShipmentItem } from '../shipments/entities/shipment-item.entity';
import { User, UserRole } from '../users/entities/user.entity';
import { CreateOrderItemDto } from './dto/create-order-item.dto';
import { UpdateOrderItemDto } from './dto/update-order-item.dto';
import { UpdateOrderDto } from './dto/update-order.dto';
import { OrderItem } from './entities/order-item.entity';
import { Order, OrderStatus } from './entities/order.entity';

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,

    @InjectRepository(OrderItem)
    private readonly orderItemRepository: Repository<OrderItem>,

    @InjectRepository(User)
    private readonly userRepository: Repository<User>,

    @Optional()
    @Inject(CLOUD_NOTIFICATION_SENDER)
    private readonly cloudNotificationSender?: CloudNotificationSender,
  ) {}

  async createOrder(
    userId: number,
    data: {
      items: {
        productName: string;
        productUrl?: string;
        quantity: number;
        unitPrice?: number;
        currency?: string;
        notes?: string;
      }[];
      notes?: string;
    },
  ) {
    const customer = await this.userRepository.findOne({
      where: {
        id: userId,
        isActive: true,
      },
    });

    if (!customer) {
      throw new NotFoundException('Customer not found');
    }

    if (!data.items || data.items.length === 0) {
      throw new BadRequestException('Order must contain at least one item');
    }

    const order = this.orderRepository.create({
      orderNumber: `ORD-${Date.now()}`,
      customer,
      status: OrderStatus.PENDING,
      notes: data.notes ?? null,
    });

    const savedOrder = await this.orderRepository.save(order);

    const items = data.items.map((item) =>
      this.orderItemRepository.create({
        ...item,
        order: savedOrder,
      }),
    );

    await this.orderItemRepository.save(items);

    return this.findOne(savedOrder.id, customer);
  }

  async findAll(user: User) {
    if (user.role === UserRole.ADMIN) {
      return this.orderRepository.find({
        relations: {
          customer: true,
          agent: true,
          items: true,
        },
        order: {
          createdAt: 'DESC',
        },
      });
    }

    if (user.role === UserRole.AGENT) {
      return this.orderRepository.find({
        where: {
          agent: {
            id: user.id,
          },
        },
        relations: {
          customer: true,
          agent: true,
          items: true,
        },
        order: {
          createdAt: 'DESC',
        },
      });
    }

    return this.orderRepository.find({
      where: {
        customer: {
          id: user.id,
        },
      },
      relations: {
        items: true,
      },
      order: {
        createdAt: 'DESC',
      },
    });
  }

  async findOne(orderId: number, user: User) {
    const order = await this.orderRepository.findOne({
      where: {
        id: orderId,
      },
      relations: {
        customer: true,
        agent: true,
        items: true,
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (user.role === UserRole.CUSTOMER && order.customer.id !== user.id) {
      throw new ForbiddenException('You are not allowed to access this order');
    }

    if (user.role === UserRole.AGENT && order.agent?.id !== user.id) {
      throw new ForbiddenException('You are not allowed to access this order');
    }

    return order;
  }

  async updateOrder(orderId: number, data: UpdateOrderDto, user: User) {
    const order = await this.findEditableOrder(orderId, user, 'update');

    if (data.notes !== undefined) {
      order.notes = data.notes;
    }

    await this.orderRepository.save(order);

    return this.findOne(orderId, user);
  }

  async updateOrderItem(
    orderId: number,
    itemId: number,
    data: UpdateOrderItemDto,
    user: User,
  ) {
    await this.findEditableOrder(orderId, user, 'update');

    const item = await this.orderItemRepository.findOne({
      where: {
        id: itemId,
        order: {
          id: orderId,
        },
      },
    });

    if (!item) {
      throw new NotFoundException('Order item not found');
    }

    Object.assign(item, data);

    await this.orderItemRepository.save(item);

    return this.findOne(orderId, user);
  }

  async deleteOrderItem(orderId: number, itemId: number, user: User) {
    await this.findEditableOrder(orderId, user, 'update');

    const item = await this.orderItemRepository.findOne({
      where: {
        id: itemId,
        order: {
          id: orderId,
        },
      },
    });

    if (!item) {
      throw new NotFoundException('Order item not found');
    }

    const itemsCount = await this.orderItemRepository.count({
      where: {
        order: {
          id: orderId,
        },
      },
    });

    if (itemsCount <= 1) {
      throw new BadRequestException('An order must contain at least one item');
    }

    await this.orderItemRepository.remove(item);

    return this.findOne(orderId, user);
  }

  async addOrderItem(orderId: number, data: CreateOrderItemDto, user: User) {
    const order = await this.findEditableOrder(orderId, user, 'update');

    const item = this.orderItemRepository.create({
      productName: data.productName,
      productUrl: data.productUrl,
      quantity: data.quantity,
      unitPrice: data.unitPrice,
      currency: data.currency,
      notes: data.notes,
      order,
    });

    await this.orderItemRepository.save(item);

    return this.findOne(orderId, user);
  }

  async deleteOrder(orderId: number, user: User) {
    const order = await this.findEditableOrder(orderId, user, 'delete');

    const [invoiceCount, shipmentLinksCount] = await Promise.all([
      this.orderRepository.manager.count(Invoice, {
        where: { order: { id: orderId } },
      }),
      this.orderRepository.manager.count(ShipmentItem, {
        where: { orderItem: { order: { id: orderId } } },
      }),
    ]);

    if (invoiceCount > 0 || shipmentLinksCount > 0) {
      throw new ConflictException(
        'Cannot delete an order that already has an invoice or shipment items',
      );
    }

    await this.orderRepository.remove(order);

    return { message: 'Order deleted successfully' };
  }

  private async findEditableOrder(
    orderId: number,
    user: User,
    action: 'update' | 'delete',
  ) {
    const order = await this.orderRepository.findOne({
      where: { id: orderId },
      relations: { customer: true },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (
      user.role !== UserRole.ADMIN &&
      (user.role !== UserRole.CUSTOMER || order.customer.id !== user.id)
    ) {
      throw new ForbiddenException(
        `You are not allowed to ${action} this order`,
      );
    }

    if (
      user.role === UserRole.CUSTOMER &&
      order.status !== OrderStatus.PENDING
    ) {
      throw new BadRequestException('Only pending orders can be edited');
    }

    return order;
  }

  async assignOrder(orderId: number, agentId: number, user: User) {
    if (user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only admin can assign orders');
    }

    const order = await this.orderRepository.findOne({
      where: {
        id: orderId,
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    const agent = await this.userRepository.findOne({
      where: {
        id: agentId,
        role: UserRole.AGENT,
        isActive: true,
      },
    });

    if (!agent) {
      throw new NotFoundException('Active agent not found');
    }

    order.agent = agent;

    return this.orderRepository.save(order);
  }

  async updateStatus(orderId: number, status: OrderStatus, user: User) {
    if (user.role !== UserRole.ADMIN && user.role !== UserRole.AGENT) {
      throw new ForbiddenException('You are not allowed to update order status');
    }

    const order = await this.orderRepository.findOne({
      where: {
        id: orderId,
      },
      relations: {
        agent: true,
        customer: true,
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (user.role === UserRole.AGENT && order.agent?.id !== user.id) {
      throw new ForbiddenException('You can only update orders assigned to you');
    }

    if (!Object.values(OrderStatus).includes(status)) {
      throw new BadRequestException('Invalid order status');
    }

    order.status = status;

    const savedOrder = await this.orderRepository.save(order);

    if (this.cloudNotificationSender && order.customer) {
      try {
        await this.cloudNotificationSender.sendOrderStatusNotifications([
          {
            orderNumber: savedOrder.orderNumber,
            status,
            customerEmail: order.customer.email,
            customerName: order.customer.fullName,
          },
        ]);
      } catch (error) {
        this.logger.error('Could not dispatch cloud notification', error);
      }
    }

    return savedOrder;
  }
}
