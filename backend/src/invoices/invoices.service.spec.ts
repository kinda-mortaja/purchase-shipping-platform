import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';

import { InvoicesService } from './invoices.service';
import { Invoice, PaymentStatus } from './entities/invoice.entity';
import { Order } from '../orders/entities/order.entity';
import { ShipmentItem } from '../shipments/entities/shipment-item.entity';
import { UserRole } from '../users/entities/user.entity';

describe('InvoicesService', () => {
  let service: InvoicesService;

  const agent = { id: 2, email: 'agent@test.com', role: UserRole.AGENT };
  const customer = {
    id: 3,
    email: 'customer@test.com',
    role: UserRole.CUSTOMER,
  };
  const order = {
    id: 7,
    orderNumber: 'ORD-7',
    agent: { id: 2 },
    items: [
      {
        id: 1,
        productName: 'Dress',
        quantity: 2,
        unitPrice: '19.99',
        currency: 'USD',
      },
      {
        id: 2,
        productName: 'Shoes',
        quantity: 1,
        unitPrice: '35.50',
        currency: 'USD',
      },
    ],
  };
  const shipment = { id: 4, shippingCost: '12.00', currency: 'USD' };

  const invoiceRepository = { findOne: jest.fn(), save: jest.fn() };
  const orderRepository = { findOne: jest.fn() };
  const shipmentItemRepository = { find: jest.fn() };

  beforeEach(async () => {
    jest.resetAllMocks();
    orderRepository.findOne.mockResolvedValue(order);
    shipmentItemRepository.find.mockResolvedValue([{ shipment }, { shipment }]);
    invoiceRepository.findOne.mockResolvedValue(null);
    invoiceRepository.save.mockImplementation(async (invoice) => invoice);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InvoicesService,
        { provide: getRepositoryToken(Invoice), useValue: invoiceRepository },
        { provide: getRepositoryToken(Order), useValue: orderRepository },
        {
          provide: getRepositoryToken(ShipmentItem),
          useValue: shipmentItemRepository,
        },
      ],
    }).compile();

    service = module.get<InvoicesService>(InvoicesService);
  });

  it('should add commission, shipping and other fees to the items total', async () => {
    const result = await service.calculate(
      { orderId: 7, commissionRate: 10, otherFees: 3 },
      agent,
    );

    expect(result).toMatchObject({
      subtotal: 75.48,
      commissionAmount: 7.55,
      shippingAmount: 12,
      otherFees: 3,
      totalAmount: 98.03,
      currency: 'USD',
    });
  });

  it('should use zero shipping when the order is not in a shipment', async () => {
    shipmentItemRepository.find.mockResolvedValue([]);

    const result = await service.calculate(
      { orderId: 7, commissionRate: 0 },
      agent,
    );

    expect(result.shippingAmount).toBe(0);
    expect(result.totalAmount).toBe(75.48);
  });

  it('should reject an order with an item that has no price', async () => {
    orderRepository.findOne.mockResolvedValue({
      ...order,
      items: [{ ...order.items[0], unitPrice: null }],
    });

    await expect(
      service.calculate({ orderId: 7, commissionRate: 10 }, agent),
    ).rejects.toThrow(BadRequestException);
  });

  it('should reject items with different currencies', async () => {
    orderRepository.findOne.mockResolvedValue({
      ...order,
      items: [order.items[0], { ...order.items[1], currency: 'ILS' }],
    });

    await expect(
      service.calculate({ orderId: 7, commissionRate: 10 }, agent),
    ).rejects.toThrow(BadRequestException);
  });

  it('should not let agents calculate orders that are not assigned to them', async () => {
    orderRepository.findOne.mockResolvedValue({ ...order, agent: { id: 8 } });

    await expect(
      service.calculate({ orderId: 7, commissionRate: 10 }, agent),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should not let customers calculate invoices', async () => {
    await expect(
      service.calculate({ orderId: 7, commissionRate: 10 }, customer),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should update the saved invoice instead of creating a second one', async () => {
    invoiceRepository.findOne.mockResolvedValue({
      id: 9,
      paymentStatus: PaymentStatus.UNPAID,
    });

    await service.save({ orderId: 7, commissionRate: 10 }, agent);

    expect(invoiceRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({ id: 9, totalAmount: 95.03 }),
    );
  });

  it('should not change an invoice that has a payment', async () => {
    invoiceRepository.findOne.mockResolvedValue({
      id: 9,
      paymentStatus: PaymentStatus.PAID,
    });

    await expect(
      service.save({ orderId: 7, commissionRate: 10 }, agent),
    ).rejects.toThrow(ConflictException);
    expect(invoiceRepository.save).not.toHaveBeenCalled();
  });
});
