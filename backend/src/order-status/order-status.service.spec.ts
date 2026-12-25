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
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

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
    },
    {
      id: 2,
      orderNumber: 'ORD-2',
      status: OrderStatus.APPROVED,
      customer: { id: 4 },
    },
  ];

  const manager = { update: jest.fn() };
  const orderRepository = {
    find: jest.fn(),
    manager: { transaction: jest.fn() },
  };
  const notificationsService = { createMany: jest.fn() };
  const activityLogsService = { create: jest.fn() };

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
        { provide: ActivityLogsService, useValue: activityLogsService },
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
    expect(activityLogsService.create).toHaveBeenCalledTimes(1);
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

  it('should not let customers change order statuses', async () => {
    await expect(
      service.updateMany(
        { orderIds: [1], status: OrderStatus.CANCELLED },
        customer,
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
