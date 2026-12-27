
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

import { UpdateOrderDto } from './dto/update-order.dto';
import { UpdateOrderItemDto } from './dto/update-order-item.dto';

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

  // Get orders according to user role
  async findAll(user: User) {
    // Admin can see all orders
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

    // Agent can see only assigned orders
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

    // Customer can see only their own orders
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

    // Customer can access only their own orders
    if (
      user.role === UserRole.CUSTOMER &&
      order.customer.id !== user.id
    ) {
      throw new ForbiddenException(
        'You are not allowed to access this order',
      );
    }

    // Agent can access only orders assigned to them
    if (
      user.role === UserRole.AGENT &&
      order.agent?.id !== user.id
    ) {
      throw new ForbiddenException(
        'You are not allowed to access this order',
      );
    }

    return order;
  }

  // Update order details (Admin or order owner)
  async updateOrder(
    orderId: number,
    data: UpdateOrderDto,
    user: User,
  ) {
    const order = await this.orderRepository.findOne({
      where: {
        id: orderId,
      },
      relations: {
        customer: true,
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    // Only admin or the order owner can edit
    if (
      user.role !== UserRole.ADMIN &&
      (
        user.role !== UserRole.CUSTOMER ||
        order.customer.id !== user.id
      )
    ) {
      throw new ForbiddenException(
        'You are not allowed to update this order',
      );
    }

    // Customers can edit pending orders only
    if (
      user.role === UserRole.CUSTOMER &&
      order.status !== OrderStatus.PENDING
    ) {
      throw new BadRequestException(
        'Only pending orders can be edited',
      );
    }

    if (data.notes !== undefined) {
      order.notes = data.notes;
    }

    await this.orderRepository.save(order);

    return this.findOne(orderId, user);
  }

  // Update an order item
  async updateOrderItem(
    orderId: number,
    itemId: number,
    data: UpdateOrderItemDto,
    user: User,
  ) {
    const order = await this.orderRepository.findOne({
      where: {
        id: orderId,
      },
      relations: {
        customer: true,
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    // Only admin or the order owner can edit
    if (
      user.role !== UserRole.ADMIN &&
      (
        user.role !== UserRole.CUSTOMER ||
        order.customer.id !== user.id
      )
    ) {
      throw new ForbiddenException(
        'You are not allowed to update this order',
      );
    }

    // Customers can edit pending orders only
    if (
      user.role === UserRole.CUSTOMER &&
      order.status !== OrderStatus.PENDING
    ) {
      throw new BadRequestException(
        'Only pending orders can be edited',
      );
    }

    // Find item inside the specified order
    const item = await this.orderItemRepository.findOne({
      where: {
        id: itemId,
        order: {
          id: orderId,
        },
      },
    });

    if (!item) {
      throw new NotFoundException(
        'Order item not found',
      );
    }

    // Update only the supplied fields
    Object.assign(item, data);

    await this.orderItemRepository.save(item);

    return this.findOne(orderId, user);
  }

  // Delete an order item
  async deleteOrderItem(
    orderId: number,
    itemId: number,
    user: User,
  ) {
    const order = await this.orderRepository.findOne({
      where: {
        id: orderId,
      },
      relations: {
        customer: true,
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    // Only admin or the order owner can delete items
    if (
      user.role !== UserRole.ADMIN &&
      (
        user.role !== UserRole.CUSTOMER ||
        order.customer.id !== user.id
      )
    ) {
      throw new ForbiddenException(
        'You are not allowed to delete items from this order',
      );
    }

    // Customers can edit pending orders only
    if (
      user.role === UserRole.CUSTOMER &&
      order.status !== OrderStatus.PENDING
    ) {
      throw new BadRequestException(
        'Only pending orders can be edited',
      );
    }

    // Find item inside the specified order
    const item = await this.orderItemRepository.findOne({
      where: {
        id: itemId,
        order: {
          id: orderId,
        },
      },
    });

    if (!item) {
      throw new NotFoundException(
        'Order item not found',
      );
    }

    // Prevent deleting the last item
    const itemsCount = await this.orderItemRepository.count({
      where: {
        order: {
          id: orderId,
        },
      },
    });

    if (itemsCount <= 1) {
      throw new BadRequestException(
        'An order must contain at least one item',
      );
    }

    await this.orderItemRepository.remove(item);

    return this.findOne(orderId, user);
  }

  // Assign order to an agent (Admin only)
  async assignOrder(
    orderId: number,
    agentId: number,
    user: User,
  ) {
    if (user.role !== UserRole.ADMIN) {
      throw new ForbiddenException(
        'Only admin can assign orders',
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

  // Update order status (Admin or assigned Agent)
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
      relations: {
        agent: true,
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    // Agent can update only assigned orders
    if (
      user.role === UserRole.AGENT &&
      order.agent?.id !== user.id
    ) {
      throw new ForbiddenException(
        'You can only update orders assigned to you',
      );
    }

    if (!Object.values(OrderStatus).includes(status)) {
      throw new BadRequestException('Invalid order status');
    }

    order.status = status;

    return this.orderRepository.save(order);
  }
}
