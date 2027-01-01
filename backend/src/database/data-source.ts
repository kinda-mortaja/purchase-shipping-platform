
import 'reflect-metadata';
import 'dotenv/config';

import { DataSource } from 'typeorm';

import { User } from '../users/entities/user.entity';
import { Order } from '../orders/entities/order.entity';
import { OrderItem } from '../orders/entities/order-item.entity';
import { Shipment } from '../shipments/entities/shipment.entity';
import { ShipmentItem } from '../shipments/entities/shipment-item.entity';
import { Invoice } from '../invoices/entities/invoice.entity';

export default new DataSource({
  type: 'mysql',
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  username: process.env.DB_USERNAME,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  ssl:
    process.env.DB_SSL === 'true'
      ? { rejectUnauthorized: false }
      : undefined,

  entities: [
    User,
    Order,
    OrderItem,
    Shipment,
    ShipmentItem,
    Invoice,
  ],

  migrations: ['src/database/migrations/*.ts'],

  synchronize: false,
});