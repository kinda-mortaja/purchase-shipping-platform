import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';

import { OrderStatusService } from './order-status.service';
import { Order, OrderStatus } from '../orders/entities/order.entity';
import { UserRole } from '../users/entities/user.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { CLOUD_NOTIFICATION_SENDER } from '../cloud-notifications/interfaces/cloud-notification-sender.interface';

describe('OrderStatusService', () => {
  let service: OrderStatusService;

  const admin = { id: 1, email: 'admin@test.com', role: UserRole.ADMIN };
  const agent = { id: 2, email: 'agent@test.com', role: UserRole.AGENT };
  const customer = {
    id: 3,
    email: 'customer@test.com',
    role: UserRole.CUSTOMER,
  };
  const orders = [
    {
      id: 1,
      orderNumber: 'ORD-1',
      status: OrderStatus.APPROVED,
      customer: { id: 3 },
      agent: { id: 2 },
    },
    {
      id: 2,
      orderNumber: 'ORD-2',
      status: OrderStatus.APPROVED,
      customer: { id: 4 },
      agent: { id: 2 },
    },
  ];

  const manager = { update: jest.fn() };
  const orderRepository = {
    find: jest.fn(),
    manager: { transaction: jest.fn() },
  };
  const notificationsService = { createMany: jest.fn() };
  const cloudNotificationSender = {
    getChannelStatus: jest.fn(),
    sendOrderStatusNotifications: jest.fn(),
    sendTestNotification: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    orderRepository.find.mockResolvedValue(orders);
    orderRepository.manager.transaction.mockImplementation((work) =>
      work(manager),
    );
    manager.update.mockResolvedValue({ affected: 2 });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrderStatusService,
        { provide: getRepositoryToken(Order), useValue: orderRepository },
        { provide: NotificationsService, useValue: notificationsService },
        {
          provide: CLOUD_NOTIFICATION_SENDER,
          useValue: cloudNotificationSender,
        },
      ],
    }).compile();

    service = module.get<OrderStatusService>(OrderStatusService);
  });

  it('should update the orders and notify every customer', async () => {
    const result = await service.updateMany(
      { orderIds: [1, 2], status: OrderStatus.PURCHASED },
      agent,
    );

    expect(result.updated).toBe(2);
    expect(manager.update).toHaveBeenCalledWith(Order, expect.anything(), {
      status: OrderStatus.PURCHASED,
    });
    expect(notificationsService.createMany).toHaveBeenCalledWith([
      expect.objectContaining({ userId: 3, orderId: 1 }),
      expect.objectContaining({ userId: 4, orderId: 2 }),
    ]);
  });

  it('should not update anything when one order cannot move to the new status', async () => {
    orderRepository.find.mockResolvedValue([
      orders[0],
      { ...orders[1], status: OrderStatus.PENDING },
    ]);

    await expect(
      service.updateMany(
        { orderIds: [1, 2], status: OrderStatus.PURCHASED },
        agent,
      ),
    ).rejects.toThrow(BadRequestException);
    expect(manager.update).not.toHaveBeenCalled();
  });

  it('should reject ids that do not exist', async () => {
    orderRepository.find.mockResolvedValue([orders[0]]);

    await expect(
      service.updateMany(
        { orderIds: [1, 99], status: OrderStatus.PURCHASED },
        agent,
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('should fail when another user changed one of the orders first', async () => {
    manager.update.mockResolvedValue({ affected: 1 });

    await expect(
      service.updateMany(
        { orderIds: [1, 2], status: OrderStatus.PURCHASED },
        agent,
      ),
    ).rejects.toThrow(ConflictException);
    expect(notificationsService.createMany).not.toHaveBeenCalled();
  });

  it('should let only the admin approve orders', async () => {
    orderRepository.find.mockResolvedValue(
      orders.map((order) => ({ ...order, status: OrderStatus.UNDER_REVIEW })),
    );
    const approve = { orderIds: [1, 2], status: OrderStatus.APPROVED };

    await expect(service.updateMany(approve, agent)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.updateMany(approve, admin)).resolves.toMatchObject({
      updated: 2,
    });
  });

  it('should not let agents update orders that are not assigned to them', async () => {
    orderRepository.find.mockResolvedValue([
      orders[0],
      { ...orders[1], agent: null },
    ]);
    const purchase = { orderIds: [1, 2], status: OrderStatus.PURCHASED };

    await expect(service.updateMany(purchase, agent)).rejects.toThrow(
      ForbiddenException,
    );
    expect(manager.update).not.toHaveBeenCalled();
    await expect(service.updateMany(purchase, admin)).resolves.toMatchObject({
      updated: 2,
    });
  });

  it('should not let customers change order statuses', async () => {
    await expect(
      service.updateMany(
        { orderIds: [1], status: OrderStatus.CANCELLED },
        customer,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('dispatches cloud notifications without failing when cloud provider errors', async () => {
    cloudNotificationSender.sendOrderStatusNotifications.mockRejectedValue(
      new Error('Provider timeout'),
    );

    const result = await service.updateMany(
      { orderIds: [1, 2], status: OrderStatus.PURCHASED, note: 'Shipped' },
      agent,
    );

    expect(result.updated).toBe(2);
    expect(
      cloudNotificationSender.sendOrderStatusNotifications,
    ).toHaveBeenCalledWith([
      expect.objectContaining({
        orderNumber: 'ORD-1',
        status: OrderStatus.PURCHASED,
        note: 'Shipped',
      }),
      expect.objectContaining({
        orderNumber: 'ORD-2',
        status: OrderStatus.PURCHASED,
        note: 'Shipped',
      }),
    ]);
  });
});
