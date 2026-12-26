
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Order, OrderStatus } from './entities/order.entity';
import { OrderItem } from './entities/order-item.entity';
import { User, UserRole } from '../users/entities/user.entity';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,

    @InjectRepository(OrderItem)
    private readonly orderItemRepository: Repository<OrderItem>,

    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  // Create a new order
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
      throw new BadRequestException(
        'Order must contain at least one item',
      );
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

  // Get all orders according to user role
  async findAll(user: User) {
    if (
      user.role === UserRole.ADMIN ||
      user.role === UserRole.AGENT
    ) {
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

  // Get one order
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

    if (
      user.role === UserRole.CUSTOMER &&
      order.customer.id !== user.id
    ) {
      throw new ForbiddenException(
        'You are not allowed to access this order',
      );
    }

    return order;
  }

  // Update order status
  async updateStatus(
    orderId: number,
    status: OrderStatus,
    user: User,
  ) {
    if (
      user.role !== UserRole.ADMIN &&
      user.role !== UserRole.AGENT
    ) {
      throw new ForbiddenException(
        'You are not allowed to update order status',
      );
    }

    const order = await this.orderRepository.findOne({
      where: {
        id: orderId,
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (!Object.values(OrderStatus).includes(status)) {
      throw new BadRequestException('Invalid order status');
    }

    order.status = status;

    return this.orderRepository.save(order);
  }
}
