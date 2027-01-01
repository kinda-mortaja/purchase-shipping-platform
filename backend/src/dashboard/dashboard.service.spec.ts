import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';

import { Invoice, PaymentStatus } from '../invoices/entities/invoice.entity';
import { OrderItem } from '../orders/entities/order-item.entity';
import { Order, OrderStatus } from '../orders/entities/order.entity';
import { ShipmentItem } from '../shipments/entities/shipment-item.entity';
import { Shipment, ShipmentStatus } from '../shipments/entities/shipment.entity';
import { UserRole } from '../users/entities/user.entity';
import { DashboardService } from './dashboard.service';

function createQueryBuilderMock(result: any, isOne = false) {
  const qb: Record<string, jest.Mock> = {};
  const chain = () => qb;

  qb.select = jest.fn(chain);
  qb.addSelect = jest.fn(chain);
  qb.innerJoin = jest.fn(chain);
  qb.leftJoin = jest.fn(chain);
  qb.where = jest.fn(chain);
  qb.andWhere = jest.fn(chain);
  qb.groupBy = jest.fn(chain);
  qb.addGroupBy = jest.fn(chain);
  qb.orderBy = jest.fn(chain);
  qb.addOrderBy = jest.fn(chain);
  qb.limit = jest.fn(chain);
  qb.getRawMany = jest.fn().mockResolvedValue(result);
  qb.getRawOne = jest.fn().mockResolvedValue(isOne ? result : result[0]);

  return qb;
}

describe('DashboardService', () => {
  let service: DashboardService;

  const admin = { id: 1, email: 'admin@test.com', role: UserRole.ADMIN };
  const agent = { id: 2, email: 'agent@test.com', role: UserRole.AGENT };
  const customer = { id: 3, email: 'cust@test.com', role: UserRole.CUSTOMER };

  let orderStatusQb: ReturnType<typeof createQueryBuilderMock>;
  let recentOrdersQb: ReturnType<typeof createQueryBuilderMock>;
  let itemsQb: ReturnType<typeof createQueryBuilderMock>;
  let invoicesQb: ReturnType<typeof createQueryBuilderMock>;
  let shipmentsStatusQb: ReturnType<typeof createQueryBuilderMock>;
  let activeShipmentsQb: ReturnType<typeof createQueryBuilderMock>;
  let shipmentItemStatusQb: ReturnType<typeof createQueryBuilderMock>;
  let shipmentItemActiveQb: ReturnType<typeof createQueryBuilderMock>;

  const orderRepository = { createQueryBuilder: jest.fn() };
  const orderItemRepository = { createQueryBuilder: jest.fn() };
  const shipmentRepository = { createQueryBuilder: jest.fn() };
  const shipmentItemRepository = { createQueryBuilder: jest.fn() };
  const invoiceRepository = { createQueryBuilder: jest.fn() };

  beforeEach(async () => {
    jest.resetAllMocks();

    orderStatusQb = createQueryBuilderMock([
      { status: OrderStatus.PENDING, count: '2' },
      { status: OrderStatus.APPROVED, count: '3' },
    ]);
    recentOrdersQb = createQueryBuilderMock([
      {
        id: 10,
        orderNumber: 'ORD-10',
        status: OrderStatus.APPROVED,
        customerName: 'Noor',
        itemsCount: '4',
        total: '125.50',
        currency: 'USD',
        createdAt: '2026-12-20T10:00:00.000Z',
      },
    ]);
    itemsQb = createQueryBuilderMock(
      {
        totalLines: '5',
        totalQuantity: '9',
        estimatedAmount: '250.75',
        currency: 'USD',
      },
      true,
    );
    invoicesQb = createQueryBuilderMock([
      { paymentStatus: PaymentStatus.PAID, count: '2', amount: '180.00' },
      { paymentStatus: PaymentStatus.UNPAID, count: '1', amount: '95.00' },
    ]);
    shipmentsStatusQb = createQueryBuilderMock([
      { status: ShipmentStatus.IN_TRANSIT, count: '2' },
      { status: ShipmentStatus.DELIVERED, count: '1' },
    ]);
    activeShipmentsQb = createQueryBuilderMock([
      {
        id: 4,
        shipmentNumber: 'SHP-14',
        carrier: 'Aramex',
        status: ShipmentStatus.IN_TRANSIT,
        shippingCost: '45.00',
        currency: 'USD',
        estimatedArrival: '2026-12-30',
        itemsCount: '6',
      },
    ]);
    shipmentItemStatusQb = createQueryBuilderMock([
      { status: ShipmentStatus.PREPARING, count: '1' },
    ]);
    shipmentItemActiveQb = createQueryBuilderMock([]);

    orderRepository.createQueryBuilder
      .mockReturnValueOnce(orderStatusQb)
      .mockReturnValueOnce(recentOrdersQb);
    orderItemRepository.createQueryBuilder.mockReturnValue(itemsQb);
    invoiceRepository.createQueryBuilder.mockReturnValue(invoicesQb);
    shipmentRepository.createQueryBuilder
      .mockReturnValueOnce(shipmentsStatusQb)
      .mockReturnValueOnce(activeShipmentsQb);
    shipmentItemRepository.createQueryBuilder
      .mockReturnValueOnce(shipmentItemStatusQb)
      .mockReturnValueOnce(shipmentItemActiveQb);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DashboardService,
        { provide: getRepositoryToken(Order), useValue: orderRepository },
        { provide: getRepositoryToken(OrderItem), useValue: orderItemRepository },
        { provide: getRepositoryToken(Shipment), useValue: shipmentRepository },
        {
          provide: getRepositoryToken(ShipmentItem),
          useValue: shipmentItemRepository,
        },
        { provide: getRepositoryToken(Invoice), useValue: invoiceRepository },
      ],
    }).compile();

    service = module.get<DashboardService>(DashboardService);
  });

  it('aggregates full dashboard summary and distributions for admin', async () => {
    const result = await service.getSummary(admin);

    expect(result.summary).toEqual({
      totalOrders: 5,
      totalItems: 9,
      totalItemLines: 5,
      activeShipmentsCount: 2,
      totalEstimatedAmount: 250.75,
      totalInvoicedAmount: 275,
      paidInvoicesCount: 2,
      unpaidInvoicesCount: 1,
      currency: 'USD',
    });
    expect(result.ordersByStatus).toHaveLength(Object.values(OrderStatus).length);
    expect(result.shipmentsByStatus).toHaveLength(
      Object.values(ShipmentStatus).length,
    );
    expect(result.invoicesByPaymentStatus).toHaveLength(
      Object.values(PaymentStatus).length,
    );
    expect(result.activeShipments[0]).toMatchObject({
      shipmentNumber: 'SHP-14',
      shippingCost: 45,
      itemsCount: 6,
    });
    expect(orderStatusQb.andWhere).not.toHaveBeenCalled();
    expect(shipmentRepository.createQueryBuilder).toHaveBeenCalledTimes(2);
  });

  it('scopes dashboard queries to customer orders and linked shipments', async () => {
    await service.getSummary(customer);

    expect(orderStatusQb.innerJoin).toHaveBeenCalledWith(
      'orders.customer',
      'scopeCustomer',
    );
    expect(orderStatusQb.andWhere).toHaveBeenCalledWith(
      'scopeCustomer.id = :scopeUserId',
      { scopeUserId: customer.id },
    );
    expect(shipmentItemRepository.createQueryBuilder).toHaveBeenCalledTimes(2);
    expect(shipmentRepository.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('scopes dashboard queries to assigned agent orders', async () => {
    await service.getSummary(agent);

    expect(orderStatusQb.innerJoin).toHaveBeenCalledWith(
      'orders.agent',
      'scopeAgent',
    );
    expect(orderStatusQb.andWhere).toHaveBeenCalledWith(
      'scopeAgent.id = :scopeUserId',
      { scopeUserId: agent.id },
    );
  });
});
