import 'reflect-metadata';
import 'dotenv/config';

import * as bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

import AppDataSource from './data-source';
import { Invoice, PaymentStatus } from '../invoices/entities/invoice.entity';
import { OrderItem } from '../orders/entities/order-item.entity';
import { Order, OrderStatus } from '../orders/entities/order.entity';
import { PreferenceSchema } from '../preferences/schemas/preference.schema';
import { ShipmentItem } from '../shipments/entities/shipment-item.entity';
import { Shipment, ShipmentStatus } from '../shipments/entities/shipment.entity';
import { User, UserRole } from '../users/entities/user.entity';

async function runSeed() {
  await AppDataSource.initialize();

  const userRepo = AppDataSource.getRepository(User);
  const shipmentRepo = AppDataSource.getRepository(Shipment);
  const orderRepo = AppDataSource.getRepository(Order);
  const itemRepo = AppDataSource.getRepository(OrderItem);
  const shipmentItemRepo = AppDataSource.getRepository(ShipmentItem);
  const invoiceRepo = AppDataSource.getRepository(Invoice);

  const ensureUser = async (params: {
    fullName: string;
    email: string;
    password: string;
    phone: string;
    role: UserRole;
  }) => {
    const existing = await userRepo.findOne({ where: { email: params.email } });
    if (existing) {
      return existing;
    }

    const passwordHash = await bcrypt.hash(params.password, 12);
    return userRepo.save(
      userRepo.create({
        fullName: params.fullName,
        email: params.email,
        passwordHash,
        phone: params.phone,
        role: params.role,
        isActive: true,
      }),
    );
  };

  const admin = await ensureUser({
    fullName: 'Amal Mortaja',
    email: process.env.SEED_ADMIN_EMAIL ?? 'admin@batch.ps',
    password: process.env.SEED_ADMIN_PASSWORD ?? 'Admin1234!',
    phone: '0599111222',
    role: UserRole.ADMIN,
  });

  const agent = await ensureUser({
    fullName: 'Lina Hassouna',
    email: process.env.SEED_AGENT_EMAIL ?? 'agent@batch.ps',
    password: process.env.SEED_AGENT_PASSWORD ?? 'Agent1234!',
    phone: '0599333444',
    role: UserRole.AGENT,
  });

  const customer = await ensureUser({
    fullName: 'Sara Al-Masri',
    email: process.env.SEED_CUSTOMER_EMAIL ?? 'sara@batch.ps',
    password: process.env.SEED_CUSTOMER_PASSWORD ?? 'Customer1234!',
    phone: '0599555666',
    role: UserRole.CUSTOMER,
  });

  let shipment = await shipmentRepo.findOne({
    where: { shipmentNumber: 'SHP-014' },
  });
  if (!shipment) {
    shipment = await shipmentRepo.save(
      shipmentRepo.create({
        shipmentNumber: 'SHP-014',
        carrier: 'Aramex',
        trackingNumber: 'ARX-2026-014',
        status: ShipmentStatus.PREPARING,
        shippingCost: 14,
        currency: 'USD',
        estimatedArrival: new Date('2027-01-10'),
      }),
    );
  }

  let order = await orderRepo.findOne({
    where: { orderNumber: 'ORD-1001' },
    relations: { items: true },
  });
  if (!order) {
    order = await orderRepo.save(
      orderRepo.create({
        orderNumber: 'ORD-1001',
        customer,
        agent,
        status: OrderStatus.APPROVED,
        notes: 'Winter batch items',
      }),
    );

    const savedItems = await itemRepo.save([
      itemRepo.create({
        order,
        productName: 'Winter Knit Sweater',
        productUrl: 'https://www.shein.com/',
        quantity: 2,
        unitPrice: 22.5,
        currency: 'USD',
        notes: 'Size M, Cream',
      }),
      itemRepo.create({
        order,
        productName: 'Crossbody Bag',
        quantity: 1,
        unitPrice: 18,
        currency: 'USD',
        notes: 'Black',
      }),
    ]);

    await shipmentItemRepo.save(
      savedItems.map((orderItem) =>
        shipmentItemRepo.create({
          shipment,
          orderItem,
          quantity: orderItem.quantity,
        }),
      ),
    );

    await invoiceRepo.save(
      invoiceRepo.create({
        invoiceNumber: 'INV-00001',
        order,
        subtotal: 63,
        commissionAmount: 6.3,
        shippingAmount: 14,
        otherFees: 0,
        totalAmount: 83.3,
        currency: 'USD',
        paymentStatus: PaymentStatus.UNPAID,
        issuedAt: new Date(),
      }),
    );
  }

  if (process.env.MONGODB_URI) {
    await mongoose.connect(process.env.MONGODB_URI);
    const PreferenceModel = mongoose.model('Preference', PreferenceSchema);
    await PreferenceModel.findOneAndUpdate(
      { userId: admin.id },
      { $setOnInsert: { userId: admin.id, currency: 'USD', language: 'ar', compactTables: false } },
      { upsert: true },
    );
    await mongoose.disconnect();
  }

  await AppDataSource.destroy();
  console.log('Seed completed:', {
    admin: admin.email,
    agent: agent.email,
    customer: customer.email,
    shipment: shipment.shipmentNumber,
    order: order.orderNumber,
  });
}

void runSeed().catch(async (error) => {
  console.error('Seed failed:', error);
  if (AppDataSource.isInitialized) {
    await AppDataSource.destroy();
  }
  process.exit(1);
});
