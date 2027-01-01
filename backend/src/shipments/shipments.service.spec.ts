import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { In, Not } from 'typeorm';

import { CLOUD_NOTIFICATION_SENDER } from '../cloud-notifications/interfaces/cloud-notification-sender.interface';
import { NotificationsService } from '../notifications/notifications.service';
import { OrderItem } from '../orders/entities/order-item.entity';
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
  qb.getQuery = jest.fn(() => 'SELECT shipmentId FROM shipment_items');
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
  const manager = {
    transaction: jest.fn(),
    find: jest.fn(),
    save: jest.fn(),
  };
  const shipmentItemRepository = {
    manager,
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
    shipmentItemRepository.find.mockResolvedValue([]);
    manager.transaction.mockImplementation((run) => run(manager));
    manager.find.mockResolvedValue([]);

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

  const mockLinks = (links: unknown[]) =>
    manager.find.mockImplementation(async (entity) =>
      entity === ShipmentItem ? links : [],
    );

  const shipmentEntry = (id: number, agentId: number | null) => ({
    id,
    quantity: 1,
    orderItem: {
      id: id + 100,
      productName: `Product ${id}`,
      unitPrice: '12.50',
      currency: 'USD',
      order: {
        id: id + 200,
        orderNumber: `ORD-${id}`,
        customer: { id: 3, fullName: 'Customer' },
        agent: agentId ? { id: agentId } : null,
      },
    },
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
        agent: { id: 2 },
        items: [
          { id: 101, quantity: 2 },
          { id: 102, quantity: 1 },
        ],
      },
    ]);
    mockLinks([
      {
        shipment: { id: 1 },
        orderItem: { id: 101, order: { orderNumber: 'ORD-11' } },
      },
    ]);

    const result = await service.assignOrders(1, [11], agent);

    expect(result).toEqual({
      message: 'Orders assigned to shipment successfully',
      shipmentNumber: 'SHP-014',
      addedItems: 1,
      skippedItems: 1,
    });
    expect(manager.save).toHaveBeenCalledWith([
      { shipment, orderItem: { id: 102, quantity: 1 }, quantity: 1 },
    ]);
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

  it.each([
    ['agent', agent, 'co.agentId = :userId'],
    ['customer', customer, 'co.customerId = :userId'],
  ])(
    'lists open shipments and the ones holding orders of the %s',
    async (_role, user, ownOrders) => {
      const mainQb = createQueryBuilderMock([]);
      const subQb = createQueryBuilderMock([]);
      shipmentRepository.createQueryBuilder.mockReturnValue(mainQb);
      shipmentItemRepository.createQueryBuilder.mockReturnValue(subQb);

      await service.findAll(user);

      expect(subQb.where).toHaveBeenCalledWith(ownOrders);
      expect(mainQb.where).toHaveBeenCalledWith(
        '(shipment.status = :openStatus OR shipment.id IN (SELECT shipmentId FROM shipment_items))',
        { openStatus: 'preparing', userId: user.id },
      );
    },
  );

  it('lists every shipment for the admin', async () => {
    const mainQb = createQueryBuilderMock([]);
    shipmentRepository.createQueryBuilder.mockReturnValue(mainQb);

    await service.findAll(admin);

    expect(mainQb.where).not.toHaveBeenCalled();
  });

  it('shows an agent only the items of assigned orders', async () => {
    shipmentRepository.findOne.mockResolvedValue({
      id: 1,
      status: ShipmentStatus.SHIPPED,
    });
    shipmentItemRepository.find.mockResolvedValue([
      shipmentEntry(1, 2),
      shipmentEntry(2, 5),
      shipmentEntry(3, null),
    ]);

    const details = await service.findOne(1, agent);

    expect(details.items.map((item) => item.orderNumber)).toEqual(['ORD-1']);
  });

  it('hides a shipped shipment from an agent without orders in it', async () => {
    shipmentRepository.findOne.mockResolvedValue({
      id: 1,
      status: ShipmentStatus.SHIPPED,
    });
    shipmentItemRepository.find.mockResolvedValue([shipmentEntry(2, 5)]);

    await expect(service.findOne(1, agent)).rejects.toThrow(ForbiddenException);
  });

  it('opens a preparing shipment for an agent without showing other orders', async () => {
    shipmentRepository.findOne.mockResolvedValue({
      id: 1,
      status: ShipmentStatus.PREPARING,
    });
    shipmentItemRepository.find.mockResolvedValue([shipmentEntry(2, 5)]);

    const details = await service.findOne(1, agent);

    expect(details.items).toEqual([]);
  });

  it('lets an agent update only shipments holding assigned orders', async () => {
    shipmentRepository.findOne.mockResolvedValue({
      id: 1,
      status: ShipmentStatus.PREPARING,
    });
    shipmentRepository.save.mockImplementation(async (v) => v);
    shipmentItemRepository.count.mockResolvedValue(0);

    await expect(service.update(1, { carrier: 'DHL' }, agent)).rejects.toThrow(
      ForbiddenException,
    );
    expect(shipmentRepository.save).not.toHaveBeenCalled();

    shipmentItemRepository.count.mockResolvedValue(1);
    const updated = await service.update(1, { carrier: 'DHL' }, agent);

    expect(updated.carrier).toBe('DHL');
    expect(shipmentItemRepository.count).toHaveBeenLastCalledWith({
      where: {
        shipment: { id: 1 },
        orderItem: { order: { agent: { id: 2 } } },
      },
    });
  });

  it('rejects an agent adding orders that are not assigned to them', async () => {
    shipmentRepository.findOne.mockResolvedValue({
      id: 1,
      shipmentNumber: 'SHP-014',
      status: ShipmentStatus.PREPARING,
    });
    const order = (id: number, agentId: number | null) => ({
      id,
      orderNumber: `ORD-${id}`,
      status: OrderStatus.APPROVED,
      customer: { id: 3 },
      agent: agentId ? { id: agentId } : null,
      items: [{ id: id + 100, quantity: 1 }],
    });

    orderRepository.find.mockResolvedValue([order(11, 2), order(12, 5)]);
    await expect(service.assignOrders(1, [11, 12], agent)).rejects.toThrow(
      ForbiddenException,
    );

    orderRepository.find.mockResolvedValue([order(13, null)]);
    await expect(service.assignOrders(1, [13], agent)).rejects.toThrow(
      ForbiddenException,
    );
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('rejects orders that are already in another active shipment', async () => {
    shipmentRepository.findOne.mockResolvedValue({
      id: 1,
      shipmentNumber: 'SHP-014',
      status: ShipmentStatus.PREPARING,
    });
    orderRepository.find.mockResolvedValue([
      {
        id: 11,
        orderNumber: 'ORD-11',
        status: OrderStatus.APPROVED,
        customer: { id: 3 },
        agent: null,
        items: [
          { id: 101, quantity: 2 },
          { id: 102, quantity: 1 },
        ],
      },
    ]);
    mockLinks([
      {
        shipment: { id: 7 },
        orderItem: { id: 101, order: { orderNumber: 'ORD-11' } },
      },
      {
        shipment: { id: 7 },
        orderItem: { id: 102, order: { orderNumber: 'ORD-11' } },
      },
    ]);

    await expect(service.assignOrders(1, [11], admin)).rejects.toThrow(
      new BadRequestException(
        'These orders are already in another shipment: ORD-11',
      ),
    );
    expect(manager.save).not.toHaveBeenCalled();
    expect(notificationsService.createMany).not.toHaveBeenCalled();
  });

  it('locks the order items before looking for active shipments', async () => {
    shipmentRepository.findOne.mockResolvedValue({
      id: 1,
      shipmentNumber: 'SHP-014',
      status: ShipmentStatus.PREPARING,
    });
    orderRepository.find.mockResolvedValue([
      {
        id: 11,
        orderNumber: 'ORD-11',
        status: OrderStatus.APPROVED,
        customer: { id: 3 },
        agent: null,
        items: [{ id: 101, quantity: 2 }],
      },
    ]);

    await service.assignOrders(1, [11], admin);

    expect(manager.find).toHaveBeenNthCalledWith(1, OrderItem, {
      where: { id: In([101]) },
      lock: { mode: 'pessimistic_write' },
    });
    expect(manager.find).toHaveBeenNthCalledWith(
      2,
      ShipmentItem,
      expect.objectContaining({
        where: {
          orderItem: { id: In([101]) },
          shipment: { status: Not('cancelled') },
        },
      }),
    );
  });

  it('lets an agent remove only items of assigned orders', async () => {
    shipmentItemRepository.findOne.mockResolvedValue(shipmentEntry(2, 5));
    await expect(service.removeItem(1, 2, agent)).rejects.toThrow(
      ForbiddenException,
    );
    expect(shipmentItemRepository.remove).not.toHaveBeenCalled();

    shipmentItemRepository.findOne.mockResolvedValue(shipmentEntry(1, 2));
    await service.removeItem(1, 1, agent);
    expect(shipmentItemRepository.remove).toHaveBeenCalledTimes(1);
  });
});
