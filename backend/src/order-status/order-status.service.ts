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
import { In, Repository } from 'typeorm';

import {
  CLOUD_NOTIFICATION_SENDER,
  type CloudNotificationSender,
} from '../cloud-notifications/interfaces/cloud-notification-sender.interface';
import { AuthUser } from '../common/auth-user';
import { NotificationsService } from '../notifications/notifications.service';
import { Order, OrderStatus } from '../orders/entities/order.entity';
import { UserRole } from '../users/entities/user.entity';
import { UpdateStatusDto } from './dto/update-status.dto';

const allowedStatuses: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.PENDING]: [
    OrderStatus.UNDER_REVIEW,
    OrderStatus.APPROVED,
    OrderStatus.CANCELLED,
  ],
  [OrderStatus.UNDER_REVIEW]: [OrderStatus.APPROVED, OrderStatus.CANCELLED],
  [OrderStatus.APPROVED]: [
    OrderStatus.PURCHASING,
    OrderStatus.PURCHASED,
    OrderStatus.CANCELLED,
  ],
  [OrderStatus.PURCHASING]: [OrderStatus.PURCHASED],
  [OrderStatus.PURCHASED]: [],
  [OrderStatus.CANCELLED]: [],
};

@Injectable()
export class OrderStatusService {
  private readonly logger = new Logger(OrderStatusService.name);

  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,

    private readonly notificationsService: NotificationsService,

    @Optional()
    @Inject(CLOUD_NOTIFICATION_SENDER)
    private readonly cloudNotificationSender?: CloudNotificationSender,
  ) {}

  async updateMany(updateStatusDto: UpdateStatusDto, user: AuthUser) {
    const { orderIds, status, note } = updateStatusDto;

    if (user.role === UserRole.CUSTOMER) {
      throw new ForbiddenException('Customers cannot change order statuses');
    }

    if (status === OrderStatus.APPROVED && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only the admin can approve orders');
    }

    const orders = await this.orderRepository.find({
      where: { id: In(orderIds) },
      relations: { customer: true, agent: true },
    });

    if (orders.length !== orderIds.length) {
      throw new NotFoundException('Some of the selected orders do not exist');
    }

    if (
      user.role === UserRole.AGENT &&
      orders.some((order) => order.agent?.id !== user.id)
    ) {
      throw new ForbiddenException(
        'You can only update orders assigned to you',
      );
    }

    const statusName = status.replace('_', ' ');
    const rejected = orders.filter(
      (order) => !allowedStatuses[order.status].includes(status),
    );

    if (rejected.length > 0) {
      const numbers = rejected.map((order) => order.orderNumber).join(', ');

      throw new BadRequestException(
        `These orders cannot be changed to ${statusName}: ${numbers}`,
      );
    }

    const currentStatuses = [...new Set(orders.map((order) => order.status))];

    await this.orderRepository.manager.transaction(async (manager) => {
      const result = await manager.update(
        Order,
        { id: In(orderIds), status: In(currentStatuses) },
        { status },
      );

      if (result.affected !== orderIds.length) {
        throw new ConflictException(
          'Some orders were changed by another user, please try again',
        );
      }
    });

    try {
      await this.notificationsService.createMany(
        orders.map((order) => ({
          userId: order.customer.id,
          orderId: order.id,
          title: 'Order status updated',
          message:
            `Order ${order.orderNumber} is now ${statusName}. ${note ?? ''}`.trim(),
        })),
      );
    } catch (error) {
      this.logger.error('Could not save the notifications', error);
    }

    if (this.cloudNotificationSender) {
      try {
        await this.cloudNotificationSender.sendOrderStatusNotifications(
          orders.map((order) => ({
            orderNumber: order.orderNumber,
            status,
            customerEmail: order.customer.email,
            customerName: order.customer.fullName,
            note,
          })),
        );
      } catch (error) {
        this.logger.error('Could not dispatch cloud notifications', error);
      }
    }

    return {
      message: 'Orders updated successfully',
      updated: orders.length,
    };
  }
}
