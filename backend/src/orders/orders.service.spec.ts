import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';

import { CLOUD_NOTIFICATION_SENDER } from '../cloud-notifications/interfaces/cloud-notification-sender.interface';
import { User, UserRole } from '../users/entities/user.entity';
import { OrderItem } from './entities/order-item.entity';
import { Order, OrderStatus } from './entities/order.entity';
import { OrdersService } from './orders.service';

describe('OrdersService', () => {
  let service: OrdersService;

  const admin = { id: 1, email: 'admin@test.com', role: UserRole.ADMIN } as User;
  const customer = {
    id: 3,
    email: 'cust@test.com',
    role: UserRole.CUSTOMER,
  } as User;

  const orderRepository = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn((v) => v),
    save: jest.fn(),
    remove: jest.fn(),
    manager: { count: jest.fn() },
  };
  const orderItemRepository = {
    findOne: jest.fn(),
    count: jest.fn(),
    create: jest.fn((v) => v),
    save: jest.fn(),
    remove: jest.fn(),
  };
  const userRepository = {
    findOne: jest.fn(),
  };
  const cloudNotificationSender = {
    getChannelStatus: jest.fn(),
    sendOrderStatusNotifications: jest.fn(),
    sendTestNotification: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    orderRepository.create.mockImplementation((v) => v);
    orderItemRepository.create.mockImplementation((v) => v);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: getRepositoryToken(Order), useValue: orderRepository },
        {
          provide: getRepositoryToken(OrderItem),
          useValue: orderItemRepository,
        },
        { provide: getRepositoryToken(User), useValue: userRepository },
        {
          provide: CLOUD_NOTIFICATION_SENDER,
          useValue: cloudNotificationSender,
        },
      ],
    }).compile();

    service = module.get<OrdersService>(OrdersService);
  });

  it('adds an item to a customer pending order and rejects non-pending orders', async () => {
    const order = {
      id: 7,
      orderNumber: 'ORD-7',
      status: OrderStatus.PENDING,
      customer: { id: 3 },
      items: [],
    };
    orderRepository.findOne.mockResolvedValue(order);
    orderItemRepository.save.mockResolvedValue({});

    await service.addOrderItem(
      7,
      { productName: 'Coat', quantity: 1, unitPrice: 35 },
      customer,
    );

    expect(orderItemRepository.save).toHaveBeenCalledTimes(1);

    orderRepository.findOne.mockResolvedValue({
      ...order,
      status: OrderStatus.APPROVED,
    });
    await expect(
      service.addOrderItem(7, { productName: 'Hat', quantity: 1 }, customer),
    ).rejects.toThrow(BadRequestException);
  });

  it('deletes unlinked pending order and rejects deleting invoiced orders', async () => {
    const order = {
      id: 7,
      orderNumber: 'ORD-7',
      status: OrderStatus.PENDING,
      customer: { id: 3 },
    };
    orderRepository.findOne.mockResolvedValue(order);
    orderRepository.manager.count
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(0);

    await expect(service.deleteOrder(7, admin)).rejects.toThrow(
      ConflictException,
    );

    orderRepository.manager.count
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(0);
    const result = await service.deleteOrder(7, customer);
    expect(result).toEqual({ message: 'Order deleted successfully' });
    expect(orderRepository.remove).toHaveBeenCalledWith(order);
  });

  it('blocks other customers from deleting another user order', async () => {
    orderRepository.findOne.mockResolvedValue({
      id: 7,
      status: OrderStatus.PENDING,
      customer: { id: 99 },
    });

    await expect(service.deleteOrder(7, customer)).rejects.toThrow(
      ForbiddenException,
    );
  });
});
