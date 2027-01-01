import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UsersModule } from './users/users.module';
import { OrdersModule } from './orders/orders.module';
import { ShipmentsModule } from './shipments/shipments.module';
import { InvoicesModule } from './invoices/invoices.module';
import { AuthModule } from './auth/auth.module';
import { OrderSearchModule } from './order-search/order-search.module';
import { OrderStatusModule } from './order-status/order-status.module';
import { NotificationsModule } from './notifications/notifications.module';
import { ItemNotesModule } from './item-notes/item-notes.module';
import { PreferencesModule } from './preferences/preferences.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { ExchangeRateModule } from './exchange-rate/exchange-rate.module';
import { CloudNotificationsModule } from './cloud-notifications/cloud-notifications.module';
import { getDatabaseSecurity } from './database/database-security';
import { databaseTimezone } from './database/database-timezone';
import { RequestLoggerMiddleware } from './common/middleware/request-logger.middleware';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),


    TypeOrmModule.forRoot({
      type: 'mysql',
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT),
      username: process.env.DB_USERNAME,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_DATABASE,
      ...getDatabaseSecurity(),
      ...databaseTimezone,
      autoLoadEntities: true,
      synchronize: false,
    }),
    MongooseModule.forRoot(process.env.MONGODB_URI!),
    UsersModule,
    OrdersModule,
    ShipmentsModule,
    InvoicesModule,
    AuthModule,
    OrderSearchModule,
    OrderStatusModule,
    NotificationsModule,
    ItemNotesModule,
    PreferencesModule,
    DashboardModule,
    ExchangeRateModule,
    CloudNotificationsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestLoggerMiddleware).forRoutes('*');
  }
}
