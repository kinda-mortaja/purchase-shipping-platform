import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { PassportModule } from '@nestjs/passport';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { App } from 'supertest/types';

import { AppController } from '../src/app.controller';
import { AppService } from '../src/app.service';
import { RolesGuard } from '../src/auth/guards/roles.guard';
import { JwtStrategy } from '../src/auth/strategies/jwt.strategy';
import { CloudNotificationsController } from '../src/cloud-notifications/cloud-notifications.controller';
import { CloudNotificationsService } from '../src/cloud-notifications/cloud-notifications.service';
import { CLOUD_NOTIFICATION_SENDER } from '../src/cloud-notifications/interfaces/cloud-notification-sender.interface';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { DashboardController } from '../src/dashboard/dashboard.controller';
import { DashboardService } from '../src/dashboard/dashboard.service';
import { ExchangeRateController } from '../src/exchange-rate/exchange-rate.controller';
import { ExchangeRateService } from '../src/exchange-rate/exchange-rate.service';
import { EXCHANGE_RATE_PROVIDER } from '../src/exchange-rate/interfaces/exchange-rate-provider.interface';
import { Invoice } from '../src/invoices/entities/invoice.entity';
import { ItemNotesController } from '../src/item-notes/item-notes.controller';
import { ItemNotesService } from '../src/item-notes/item-notes.service';
import { ItemNote } from '../src/item-notes/schemas/item-note.schema';
import { NotificationsService } from '../src/notifications/notifications.service';
import { OrderItem } from '../src/orders/entities/order-item.entity';
import { Order, OrderStatus } from '../src/orders/entities/order.entity';
import { PreferencesController } from '../src/preferences/preferences.controller';
import { PreferencesService } from '../src/preferences/preferences.service';
import { Preference } from '../src/preferences/schemas/preference.schema';
import { ShipmentItem } from '../src/shipments/entities/shipment-item.entity';
import { Shipment } from '../src/shipments/entities/shipment.entity';
import { ShipmentsController } from '../src/shipments/shipments.controller';
import { ShipmentsService } from '../src/shipments/shipments.service';
import { User, UserRole } from '../src/users/entities/user.entity';
import { UsersController } from '../src/users/users.controller';
import { UsersService } from '../src/users/users.service';

describe('Platform HTTP E2E', () => {
  let app: INestApplication<App>;
  let jwtService: JwtService;

  const dashboardService = {
    getSummary: jest.fn(),
  };

  const shipmentRepoMock = {
    findOne: jest.fn(),
    create: jest.fn((v) => v),
    save: jest.fn(async (v) => ({ id: 77, ...v })),
    createQueryBuilder: jest.fn(() => {
      const qb: Record<string, any> = {};
      const chain = () => qb;
      qb.leftJoin = chain;
      qb.select = chain;
      qb.addSelect = chain;
      qb.where = chain;
      qb.groupBy = chain;
      qb.orderBy = chain;
      qb.getRawMany = async () => [];
      return qb;
    }),
  };

  const orderItemRepoMock = {
    findOne: jest.fn(async () => ({
      id: 101,
      order: {
        customer: { id: 30 },
        agent: null,
        status: OrderStatus.PENDING,
      },
    })),
  };

  const itemNoteModelMock = {
    findOne: jest.fn(() => ({ lean: async () => null })),
    findOneAndUpdate: jest.fn((_, update) => ({
      lean: async () => ({
        orderItemId: 101,
        alternatives: update.$set.alternatives ?? [],
        notes: update.$set.notes ?? '',
      }),
    })),
  };

  const userRepoMock = {
    find: jest.fn(async () => [
      { id: 2, fullName: 'Agent One', role: UserRole.AGENT, isActive: true },
    ]),
  };

  const preferenceStore = new Map<number, any>();
  const preferenceModel = {
    findOne: jest.fn(({ userId }: { userId: number }) => ({
      lean: async () => preferenceStore.get(userId) ?? null,
    })),
    findOneAndUpdate: jest.fn(
      (
        { userId }: { userId: number },
        update: { $set: Record<string, any> },
      ) => ({
        lean: async () => {
          const current = preferenceStore.get(userId) ?? {
            userId,
            currency: 'USD',
            language: 'ar',
            compactTables: false,
          };
          const next = { ...current, ...update.$set };
          preferenceStore.set(userId, next);
          return next;
        },
      }),
    ),
  };

  const originalFetch = global.fetch;

  beforeAll(async () => {
    process.env.JWT_SECRET = 'e2e-test-secret';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              JWT_SECRET: 'e2e-test-secret',
              EXCHANGE_RATE_FALLBACK_ILS: '3.65',
            }),
          ],
        }),
        PassportModule.register({ defaultStrategy: 'jwt' }),
        JwtModule.register({
          secret: 'e2e-test-secret',
          signOptions: { expiresIn: '1h' },
        }),
      ],
      controllers: [
        AppController,
        DashboardController,
        PreferencesController,
        ExchangeRateController,
        CloudNotificationsController,
        ShipmentsController,
        ItemNotesController,
        UsersController,
      ],
      providers: [
        AppService,
        JwtStrategy,
        RolesGuard,
        ConfigService,
        { provide: DashboardService, useValue: dashboardService },
        PreferencesService,
        {
          provide: getModelToken(Preference.name),
          useValue: preferenceModel,
        },
        ExchangeRateService,
        {
          provide: EXCHANGE_RATE_PROVIDER,
          useExisting: ExchangeRateService,
        },
        CloudNotificationsService,
        {
          provide: CLOUD_NOTIFICATION_SENDER,
          useExisting: CloudNotificationsService,
        },
        ShipmentsService,
        ItemNotesService,
        UsersService,
        { provide: NotificationsService, useValue: { createMany: jest.fn() } },
        { provide: getModelToken(ItemNote.name), useValue: itemNoteModelMock },
        { provide: getRepositoryToken(Order), useValue: {} },
        { provide: getRepositoryToken(OrderItem), useValue: orderItemRepoMock },
        { provide: getRepositoryToken(Shipment), useValue: shipmentRepoMock },
        { provide: getRepositoryToken(ShipmentItem), useValue: {} },
        { provide: getRepositoryToken(Invoice), useValue: {} },
        { provide: getRepositoryToken(User), useValue: userRepoMock },
      ],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    jwtService = moduleFixture.get(JwtService);
  });

  beforeEach(() => {
    preferenceStore.clear();
    dashboardService.getSummary.mockResolvedValue({
      summary: {
        totalOrders: 3,
        totalItems: 7,
        totalItemLines: 5,
        activeShipmentsCount: 1,
        totalEstimatedAmount: 150,
        totalInvoicedAmount: 180,
        paidInvoicesCount: 1,
        unpaidInvoicesCount: 1,
        currency: 'USD',
      },
      ordersByStatus: [],
      shipmentsByStatus: [],
      invoicesByPaymentStatus: [],
      activeShipments: [],
      recentOrders: [],
    });
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health returns service health status without authentication', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);

    expect(res.body).toMatchObject({
      status: 'ok',
      service: 'batch-order-organizer-api',
    });
  });

  it('rejects unauthenticated access to protected endpoints', async () => {
    const res = await request(app.getHttpServer()).get('/dashboard').expect(401);

    expect(res.body).toMatchObject({
      statusCode: 401,
      path: '/dashboard',
    });
  });

  it('returns dashboard summary for authenticated users', async () => {
    const token = await jwtService.signAsync({
      sub: 12,
      email: 'admin@test.com',
      role: UserRole.ADMIN,
    });

    const res = await request(app.getHttpServer())
      .get('/dashboard')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.summary.totalOrders).toBe(3);
    expect(dashboardService.getSummary).toHaveBeenCalledWith({
      id: 12,
      email: 'admin@test.com',
      role: UserRole.ADMIN,
    });
  });

  it('reads, updates, and validates user preferences', async () => {
    const token = await jwtService.signAsync({
      sub: 25,
      email: 'customer@test.com',
      role: UserRole.CUSTOMER,
    });

    const initial = await request(app.getHttpServer())
      .get('/preferences')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(initial.body).toEqual({
      userId: 25,
      currency: 'USD',
      language: 'ar',
      compactTables: false,
    });

    const updated = await request(app.getHttpServer())
      .patch('/preferences')
      .set('Authorization', `Bearer ${token}`)
      .send({ currency: 'ILS', language: 'en', compactTables: true })
      .expect(200);

    expect(updated.body).toEqual({
      userId: 25,
      currency: 'ILS',
      language: 'en',
      compactTables: true,
    });

    await request(app.getHttpServer())
      .patch('/preferences')
      .set('Authorization', `Bearer ${token}`)
      .send({ currency: 'EUR' })
      .expect(400);
  });

  it('enforces server-side RBAC on cloud notification test endpoint and serves live exchange rates', async () => {
    const customerToken = await jwtService.signAsync({
      sub: 30,
      email: 'buyer@test.com',
      role: UserRole.CUSTOMER,
    });
    const adminToken = await jwtService.signAsync({
      sub: 1,
      email: 'admin@test.com',
      role: UserRole.ADMIN,
    });

    await request(app.getHttpServer())
      .post('/cloud-notifications/test')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ message: 'Test' })
      .expect(403);

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        result: 'success',
        rates: { ILS: 3.7 },
      }),
    }) as unknown as typeof fetch;

    const rateRes = await request(app.getHttpServer())
      .get('/exchange-rates?base=USD&target=ILS&amount=50')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(rateRes.body).toMatchObject({
      base: 'USD',
      target: 'ILS',
      rate: 3.7,
      convertedAmount: 185,
    });
  });

  it('handles shipments RBAC, item notes, and admin users listing', async () => {
    const customerToken = await jwtService.signAsync({
      sub: 30,
      email: 'buyer@test.com',
      role: UserRole.CUSTOMER,
    });
    const adminToken = await jwtService.signAsync({
      sub: 1,
      email: 'admin@test.com',
      role: UserRole.ADMIN,
    });

    await request(app.getHttpServer())
      .post('/shipments')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ shipmentNumber: 'SHP-900' })
      .expect(403);

    const shipmentRes = await request(app.getHttpServer())
      .post('/shipments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ shipmentNumber: 'SHP-900', carrier: 'DHL', shippingCost: 15 })
      .expect(201);

    expect(shipmentRes.body.shipmentNumber).toBe('SHP-900');

    const noteRes = await request(app.getHttpServer())
      .put('/item-notes/101')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        alternatives: [{ color: 'Beige', size: 'M' }],
        notes: 'Prefer beige if white sold out',
      })
      .expect(200);

    expect(noteRes.body.alternatives).toHaveLength(1);

    await request(app.getHttpServer())
      .get('/users?role=agent')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(403);

    const usersRes = await request(app.getHttpServer())
      .get('/users?role=agent')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(usersRes.body).toHaveLength(1);
  });
});
