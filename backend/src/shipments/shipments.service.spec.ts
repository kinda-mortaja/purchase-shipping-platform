import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';

import { CLOUD_NOTIFICATION_SENDER } from '../cloud-notifications/interfaces/cloud-notification-sender.interface';
import { NotificationsService } from '../notifications/notifications.service';
import { Order, OrderStatus } from '../orders/entities/order.entity';
import { UserRole } from '../users/entities/user.entity';
import { ShipmentItem } from './entities/shipment-item.entity';
import { Shipment, ShipmentStatus } from './entities/shipment.entity';
import { ShipmentsService } from './shipments.service';

function createQueryBuilderMock(rows: any[]) {
  const qb: Record<string, jest.Mock> = {};
  const chain = () => qb;

  qb.leftJoin = jest.fn(chain);
  qb.innerJoin = jest.fn(chain);
  qb.select = jest.fn(chain);
  qb.addSelect = jest.fn(chain);
  qb.where = jest.fn(chain);
  qb.groupBy = jest.fn(chain);
  qb.orderBy = jest.fn(chain);
  qb.getQuery = jest.fn(() => '(SELECT shipmentId FROM shipment_items)');
  qb.getRawMany = jest.fn().mockResolvedValue(rows);

  return qb;
}

describe('ShipmentsService', () => {
  let service: ShipmentsService;

  const admin = { id: 1, email: 'admin@test.com', role: UserRole.ADMIN };
  const agent = { id: 2, email: 'agent@test.com', role: UserRole.AGENT };
  const customer = { id: 3, email: 'cust@test.com', role: UserRole.CUSTOMER };

  const shipmentRepository = {
    createQueryBuilder: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn((v) => v),
    save: jest.fn(),
    remove: jest.fn(),
  };
  const shipmentItemRepository = {
    createQueryBuilder: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    count: jest.fn(),
    create: jest.fn((v) => v),
    save: jest.fn(),
    remove: jest.fn(),
  };
  const orderRepository = {
    find: jest.fn(),
  };
  const notificationsService = { createMany: jest.fn() };
  const cloudNotificationSender = {
    getChannelStatus: jest.fn(),
    sendOrderStatusNotifications: jest.fn(),
    sendTestNotification: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    shipmentRepository.create.mockImplementation((v) => v);
    shipmentItemRepository.create.mockImplementation((v) => v);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ShipmentsService,
        { provide: getRepositoryToken(Shipment), useValue: shipmentRepository },
        {
          provide: getRepositoryToken(ShipmentItem),
          useValue: shipmentItemRepository,
        },
        { provide: getRepositoryToken(Order), useValue: orderRepository },
        { provide: NotificationsService, useValue: notificationsService },
        {
          provide: CLOUD_NOTIFICATION_SENDER,
          useValue: cloudNotificationSender,
        },
      ],
    }).compile();

    service = module.get<ShipmentsService>(ShipmentsService);
  });

  it('lists shipments with numeric counts and scopes customer visibility', async () => {
    const mainQb = createQueryBuilderMock([
      {
        id: 1,
        shipmentNumber: 'SHP-014',
        status: ShipmentStatus.PREPARING,
        shippingCost: '15.00',
        itemLinesCount: '2',
        totalPieces: '5',
      },
    ]);
    const subQb = createQueryBuilderMock([]);
    shipmentRepository.createQueryBuilder.mockReturnValue(mainQb);
    shipmentItemRepository.createQueryBuilder.mockReturnValue(subQb);

    const list = await service.findAll(customer);

    expect(list[0]).toMatchObject({
      shipmentNumber: 'SHP-014',
      shippingCost: 15,
      itemLinesCount: 2,
      totalPieces: 5,
    });
    expect(mainQb.where).toHaveBeenCalled();
  });

  it('creates shipment only for admin and rejects duplicate shipment numbers', async () => {
    await expect(service.create({ carrier: 'DHL' }, agent)).rejects.toThrow(
      ForbiddenException,
    );

    shipmentRepository.findOne.mockResolvedValue({ id: 9, shipmentNumber: 'SHP-014' });
    await expect(
      service.create({ shipmentNumber: 'SHP-014' }, admin),
    ).rejects.toThrow(ConflictException);

    shipmentRepository.findOne.mockResolvedValue(null);
    shipmentRepository.save.mockResolvedValue({
      id: 10,
      shipmentNumber: 'SHP-015',
      shippingCost: '20.00',
      status: ShipmentStatus.PREPARING,
    });

    const created = await service.create(
      { shipmentNumber: 'SHP-015', shippingCost: 20 },
      admin,
    );
    expect(created).toMatchObject({
      id: 10,
      shipmentNumber: 'SHP-015',
      shippingCost: 20,
    });
  });

  it('bulk assigns order items to a shipment and skips duplicates', async () => {
    const shipment = {
      id: 1,
      shipmentNumber: 'SHP-014',
      status: ShipmentStatus.PREPARING,
    };
    shipmentRepository.findOne.mockResolvedValue(shipment);
    orderRepository.find.mockResolvedValue([
      {
        id: 11,
        orderNumber: 'ORD-11',
        status: OrderStatus.APPROVED,
        customer: { id: 3 },
        items: [
          { id: 101, quantity: 2 },
          { id: 102, quantity: 1 },
        ],
      },
    ]);
    shipmentItemRepository.find.mockResolvedValue([{ orderItem: { id: 101 } }]);
    shipmentItemRepository.save.mockResolvedValue([{}]);

    const result = await service.assignOrders(1, [11], agent);

    expect(result).toEqual({
      message: 'Orders assigned to shipment successfully',
      shipmentNumber: 'SHP-014',
      addedItems: 1,
      skippedItems: 1,
    });
    expect(notificationsService.createMany).toHaveBeenCalledTimes(1);
  });

  it('rejects assigning cancelled orders or deleting non-empty shipments', async () => {
    shipmentRepository.findOne.mockResolvedValue({
      id: 1,
      status: ShipmentStatus.PREPARING,
    });
    orderRepository.find.mockResolvedValue([
      {
        id: 12,
        orderNumber: 'ORD-12',
        status: OrderStatus.CANCELLED,
        items: [{ id: 103, quantity: 1 }],
      },
    ]);

    await expect(service.assignOrders(1, [12], admin)).rejects.toThrow(
      BadRequestException,
    );

    shipmentItemRepository.count.mockResolvedValue(2);
    await expect(service.remove(1, admin)).rejects.toThrow(ConflictException);
  });
});
