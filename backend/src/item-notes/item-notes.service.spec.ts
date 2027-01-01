import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';

import { OrderItem } from '../orders/entities/order-item.entity';
import { OrderStatus } from '../orders/entities/order.entity';
import { UserRole } from '../users/entities/user.entity';
import { ItemNotesService } from './item-notes.service';
import { ItemNote } from './schemas/item-note.schema';

describe('ItemNotesService', () => {
  let service: ItemNotesService;

  const customer = { id: 3, email: 'cust@test.com', role: UserRole.CUSTOMER };
  const otherCustomer = { id: 9, email: 'other@test.com', role: UserRole.CUSTOMER };
  const admin = { id: 1, email: 'admin@test.com', role: UserRole.ADMIN };

  const findOneChain = { lean: jest.fn() };
  const findOneAndUpdateChain = { lean: jest.fn() };

  const itemNoteModel = {
    findOne: jest.fn(() => findOneChain),
    findOneAndUpdate: jest.fn(() => findOneAndUpdateChain),
  };
  const orderItemRepository = {
    findOne: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    itemNoteModel.findOne.mockReturnValue(findOneChain);
    itemNoteModel.findOneAndUpdate.mockReturnValue(findOneAndUpdateChain);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ItemNotesService,
        { provide: getModelToken(ItemNote.name), useValue: itemNoteModel },
        {
          provide: getRepositoryToken(OrderItem),
          useValue: orderItemRepository,
        },
      ],
    }).compile();

    service = module.get<ItemNotesService>(ItemNotesService);
  });

  it('returns default notes when none exist for an accessible order item', async () => {
    orderItemRepository.findOne.mockResolvedValue({
      id: 50,
      order: { customer: { id: 3 }, agent: null, status: OrderStatus.PENDING },
    });
    findOneChain.lean.mockResolvedValue(null);

    const result = await service.getForOrderItem(50, customer);

    expect(result).toEqual({
      orderItemId: 50,
      alternatives: [],
      notes: '',
    });
  });

  it('denies access to another customer order item', async () => {
    orderItemRepository.findOne.mockResolvedValue({
      id: 50,
      order: { customer: { id: 3 }, agent: null, status: OrderStatus.PENDING },
    });

    await expect(service.getForOrderItem(50, otherCustomer)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('prevents customers from editing alternatives once order is no longer pending', async () => {
    orderItemRepository.findOne.mockResolvedValue({
      id: 50,
      order: { customer: { id: 3 }, agent: null, status: OrderStatus.APPROVED },
    });

    await expect(
      service.upsertForOrderItem(
        50,
        { alternatives: [{ color: 'Navy' }] },
        customer,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('allows admin to upsert alternatives and notes in MongoDB', async () => {
    orderItemRepository.findOne.mockResolvedValue({
      id: 50,
      order: { customer: { id: 3 }, agent: null, status: OrderStatus.APPROVED },
    });
    findOneAndUpdateChain.lean.mockResolvedValue({
      orderItemId: 50,
      alternatives: [{ size: 'L', color: 'Black', note: 'Backup' }],
      notes: 'Confirm stock first',
    });

    const result = await service.upsertForOrderItem(
      50,
      {
        alternatives: [{ size: 'L', color: 'Black', note: 'Backup' }],
        notes: 'Confirm stock first',
      },
      admin,
    );

    expect(result.alternatives).toHaveLength(1);
    expect(result.notes).toBe('Confirm stock first');
  });
});
