import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { AuthUser } from '../common/auth-user';
import { OrderItem } from '../orders/entities/order-item.entity';
import { Order } from '../orders/entities/order.entity';
import { ShipmentItem } from '../shipments/entities/shipment-item.entity';
import { UserRole } from '../users/entities/user.entity';
import { SearchOrdersDto } from './dto/search-orders.dto/search-orders.dto';

@Injectable()
export class OrderSearchService {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,
  ) {}

  async search(searchOrdersDto: SearchOrdersDto, user: AuthUser) {
    const { search, status, shipmentNumber, sortBy, sortOrder, page, limit } =
      searchOrdersDto;

    const query = this.orderRepository
      .createQueryBuilder('orders')
      .innerJoin('orders.customer', 'customer')
      .select('orders.id', 'id')
      .addSelect('orders.orderNumber', 'orderNumber')
      .addSelect('orders.status', 'status')
      .addSelect('orders.createdAt', 'createdAt')
      .addSelect('customer.fullName', 'customerName')
      .addSelect(
        (subQuery) =>
          subQuery
            .select('COALESCE(SUM(item.unitPrice * item.quantity), 0)')
            .from(OrderItem, 'item')
            .where('item.orderId = orders.id'),
        'total',
      )
      .addSelect(
        (subQuery) =>
          subQuery
            .select('MIN(item.currency)')
            .from(OrderItem, 'item')
            .where('item.orderId = orders.id'),
        'currency',
      )
      .addSelect(
        (subQuery) =>
          subQuery
            .select('GROUP_CONCAT(DISTINCT shipment.shipmentNumber)')
            .from(ShipmentItem, 'shipmentItem')
            .innerJoin('shipmentItem.shipment', 'shipment')
            .innerJoin('shipmentItem.orderItem', 'item')
            .where('item.orderId = orders.id'),
        'shipmentNumber',
      );

    if (user.role === UserRole.CUSTOMER) {
      query.andWhere('customer.id = :userId', { userId: user.id });
    }

    if (user.role === UserRole.AGENT) {
      query.andWhere('orders.agentId = :userId', { userId: user.id });
    }

    if (search) {
      query.andWhere(
        '(customer.fullName LIKE :search OR orders.orderNumber LIKE :search)',
        { search: `%${search}%` },
      );
    }

    if (status) {
      query.andWhere('orders.status = :status', { status });
    }

    if (shipmentNumber) {
      const shippedOrders = query
        .subQuery()
        .select('item.orderId')
        .from(ShipmentItem, 'shipmentItem')
        .innerJoin('shipmentItem.shipment', 'shipment')
        .innerJoin('shipmentItem.orderItem', 'item')
        .where('shipment.shipmentNumber = :shipmentNumber')
        .getQuery();

      query.andWhere(`orders.id IN ${shippedOrders}`, { shipmentNumber });
    }

    const total = await query.getCount();
    const orders = await query
      .orderBy(sortBy === 'total' ? 'total' : 'orders.createdAt', sortOrder)
      .addOrderBy('orders.id', 'DESC')
      .offset((page - 1) * limit)
      .limit(limit)
      .getRawMany();

    return {
      data: orders.map((order) => ({ ...order, total: Number(order.total) })),
      total,
      page,
      limit,
    };
  }
}
