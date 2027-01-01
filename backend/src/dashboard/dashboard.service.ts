import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';

import { AuthUser } from '../common/auth-user';
import { Invoice, PaymentStatus } from '../invoices/entities/invoice.entity';
import { OrderItem } from '../orders/entities/order-item.entity';
import { Order, OrderStatus } from '../orders/entities/order.entity';
import { ShipmentItem } from '../shipments/entities/shipment-item.entity';
import { Shipment, ShipmentStatus } from '../shipments/entities/shipment.entity';
import { UserRole } from '../users/entities/user.entity';

const ACTIVE_SHIPMENT_STATUSES = [
  ShipmentStatus.PREPARING,
  ShipmentStatus.SHIPPED,
  ShipmentStatus.IN_TRANSIT,
  ShipmentStatus.CUSTOMS,
  ShipmentStatus.DELAYED,
];

@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,

    @InjectRepository(OrderItem)
    private readonly orderItemRepository: Repository<OrderItem>,

    @InjectRepository(Shipment)
    private readonly shipmentRepository: Repository<Shipment>,

    @InjectRepository(ShipmentItem)
    private readonly shipmentItemRepository: Repository<ShipmentItem>,

    @InjectRepository(Invoice)
    private readonly invoiceRepository: Repository<Invoice>,
  ) {}

  async getSummary(user: AuthUser) {
    const [
      ordersByStatusRaw,
      itemsAgg,
      invoicesByPaymentRaw,
      shipmentsByStatusRaw,
      activeShipments,
      recentOrdersRaw,
    ] = await Promise.all([
      this.getOrdersByStatus(user),
      this.getItemsTotals(user),
      this.getInvoicesByPaymentStatus(user),
      this.getShipmentsByStatus(user),
      this.getActiveShipments(user),
      this.getRecentOrders(user),
    ]);

    const orderCountMap = new Map<string, number>(
      ordersByStatusRaw.map((row) => [row.status, Number(row.count)]),
    );
    const ordersByStatus = Object.values(OrderStatus).map((status) => ({
      status,
      count: orderCountMap.get(status) ?? 0,
    }));

    const shipmentCountMap = new Map<string, number>(
      shipmentsByStatusRaw.map((row) => [row.status, Number(row.count)]),
    );
    const shipmentsByStatus = Object.values(ShipmentStatus).map((status) => ({
      status,
      count: shipmentCountMap.get(status) ?? 0,
    }));

    const invoiceMap = new Map<string, { count: number; amount: number }>(
      invoicesByPaymentRaw.map((row) => [
        row.paymentStatus,
        {
          count: Number(row.count),
          amount: Number(row.amount),
        },
      ]),
    );
    const invoicesByPaymentStatus = Object.values(PaymentStatus).map(
      (status) => ({
        status,
        count: invoiceMap.get(status)?.count ?? 0,
        amount: Number((invoiceMap.get(status)?.amount ?? 0).toFixed(2)),
      }),
    );

    const totalOrders = ordersByStatus.reduce((sum, entry) => sum + entry.count, 0);
    const activeShipmentsCount = ACTIVE_SHIPMENT_STATUSES.reduce(
      (sum, status) => sum + (shipmentCountMap.get(status) ?? 0),
      0,
    );
    const totalInvoicedAmount = invoicesByPaymentStatus.reduce(
      (sum, entry) => sum + entry.amount,
      0,
    );

    return {
      summary: {
        totalOrders,
        totalItems: Number(itemsAgg?.totalQuantity ?? 0),
        totalItemLines: Number(itemsAgg?.totalLines ?? 0),
        activeShipmentsCount,
        totalEstimatedAmount: Number(
          Number(itemsAgg?.estimatedAmount ?? 0).toFixed(2),
        ),
        totalInvoicedAmount: Number(totalInvoicedAmount.toFixed(2)),
        paidInvoicesCount: invoiceMap.get(PaymentStatus.PAID)?.count ?? 0,
        unpaidInvoicesCount:
          (invoiceMap.get(PaymentStatus.UNPAID)?.count ?? 0) +
          (invoiceMap.get(PaymentStatus.PARTIALLY_PAID)?.count ?? 0),
        currency: itemsAgg?.currency ?? 'USD',
      },
      ordersByStatus,
      shipmentsByStatus,
      invoicesByPaymentStatus,
      activeShipments: activeShipments.map((shipment) => ({
        id: shipment.id,
        shipmentNumber: shipment.shipmentNumber,
        carrier: shipment.carrier,
        status: shipment.status,
        shippingCost: Number(shipment.shippingCost ?? 0),
        currency: shipment.currency,
        estimatedArrival: shipment.estimatedArrival,
        itemsCount: Number(shipment.itemsCount ?? 0),
      })),
      recentOrders: recentOrdersRaw.map((order) => ({
        id: order.id,
        orderNumber: order.orderNumber,
        status: order.status,
        customerName: order.customerName,
        itemsCount: Number(order.itemsCount ?? 0),
        total: Number(Number(order.total ?? 0).toFixed(2)),
        currency: order.currency ?? 'USD',
        createdAt: order.createdAt,
      })),
    };
  }

  private applyOrderScope(
    qb: SelectQueryBuilder<any>,
    user: AuthUser,
    orderAlias = 'orders',
  ) {
    if (user.role === UserRole.CUSTOMER) {
      qb.innerJoin(`${orderAlias}.customer`, 'scopeCustomer').andWhere(
        'scopeCustomer.id = :scopeUserId',
        { scopeUserId: user.id },
      );
    } else if (user.role === UserRole.AGENT) {
      qb.innerJoin(`${orderAlias}.agent`, 'scopeAgent').andWhere(
        'scopeAgent.id = :scopeUserId',
        { scopeUserId: user.id },
      );
    }
    return qb;
  }

  private async getOrdersByStatus(user: AuthUser) {
    const qb = this.orderRepository
      .createQueryBuilder('orders')
      .select('orders.status', 'status')
      .addSelect('COUNT(orders.id)', 'count')
      .groupBy('orders.status');

    this.applyOrderScope(qb, user, 'orders');

    return qb.getRawMany<{ status: string; count: string }>();
  }

  private async getItemsTotals(user: AuthUser) {
    const qb = this.orderItemRepository
      .createQueryBuilder('item')
      .innerJoin('item.order', 'orders')
      .select('COUNT(item.id)', 'totalLines')
      .addSelect('COALESCE(SUM(item.quantity), 0)', 'totalQuantity')
      .addSelect(
        'COALESCE(SUM(COALESCE(item.unitPrice, 0) * item.quantity), 0)',
        'estimatedAmount',
      )
      .addSelect('MIN(item.currency)', 'currency');

    this.applyOrderScope(qb, user, 'orders');

    return qb.getRawOne<{
      totalLines: string;
      totalQuantity: string;
      estimatedAmount: string;
      currency: string | null;
    }>();
  }

  private async getInvoicesByPaymentStatus(user: AuthUser) {
    const qb = this.invoiceRepository
      .createQueryBuilder('invoice')
      .innerJoin('invoice.order', 'orders')
      .select('invoice.paymentStatus', 'paymentStatus')
      .addSelect('COUNT(invoice.id)', 'count')
      .addSelect('COALESCE(SUM(invoice.totalAmount), 0)', 'amount')
      .groupBy('invoice.paymentStatus');

    this.applyOrderScope(qb, user, 'orders');

    return qb.getRawMany<{
      paymentStatus: string;
      count: string;
      amount: string;
    }>();
  }

  private async getShipmentsByStatus(user: AuthUser) {
    if (user.role === UserRole.ADMIN) {
      return this.shipmentRepository
        .createQueryBuilder('shipment')
        .select('shipment.status', 'status')
        .addSelect('COUNT(shipment.id)', 'count')
        .groupBy('shipment.status')
        .getRawMany<{ status: string; count: string }>();
    }

    const qb = this.shipmentItemRepository
      .createQueryBuilder('shipmentItem')
      .innerJoin('shipmentItem.shipment', 'shipment')
      .innerJoin('shipmentItem.orderItem', 'item')
      .innerJoin('item.order', 'orders')
      .select('shipment.status', 'status')
      .addSelect('COUNT(DISTINCT shipment.id)', 'count')
      .groupBy('shipment.status');

    this.applyOrderScope(qb, user, 'orders');

    return qb.getRawMany<{ status: string; count: string }>();
  }

  private async getActiveShipments(user: AuthUser) {
    if (user.role === UserRole.ADMIN) {
      return this.shipmentRepository
        .createQueryBuilder('shipment')
        .leftJoin(ShipmentItem, 'shipmentItem', 'shipmentItem.shipmentId = shipment.id')
        .select('shipment.id', 'id')
        .addSelect('shipment.shipmentNumber', 'shipmentNumber')
        .addSelect('shipment.carrier', 'carrier')
        .addSelect('shipment.status', 'status')
        .addSelect('shipment.shippingCost', 'shippingCost')
        .addSelect('shipment.currency', 'currency')
        .addSelect('shipment.estimatedArrival', 'estimatedArrival')
        .addSelect('COALESCE(SUM(shipmentItem.quantity), 0)', 'itemsCount')
        .where('shipment.status IN (:...statuses)', {
          statuses: ACTIVE_SHIPMENT_STATUSES,
        })
        .groupBy('shipment.id')
        .orderBy('shipment.createdAt', 'DESC')
        .limit(5)
        .getRawMany();
    }

    const qb = this.shipmentItemRepository
      .createQueryBuilder('shipmentItem')
      .innerJoin('shipmentItem.shipment', 'shipment')
      .innerJoin('shipmentItem.orderItem', 'item')
      .innerJoin('item.order', 'orders')
      .select('shipment.id', 'id')
      .addSelect('shipment.shipmentNumber', 'shipmentNumber')
      .addSelect('shipment.carrier', 'carrier')
      .addSelect('shipment.status', 'status')
      .addSelect('shipment.shippingCost', 'shippingCost')
      .addSelect('shipment.currency', 'currency')
      .addSelect('shipment.estimatedArrival', 'estimatedArrival')
      .addSelect('COALESCE(SUM(shipmentItem.quantity), 0)', 'itemsCount')
      .where('shipment.status IN (:...statuses)', {
        statuses: ACTIVE_SHIPMENT_STATUSES,
      })
      .groupBy('shipment.id')
      .orderBy('shipment.createdAt', 'DESC')
      .limit(5);

    this.applyOrderScope(qb, user, 'orders');

    return qb.getRawMany();
  }

  private async getRecentOrders(user: AuthUser) {
    const qb = this.orderRepository
      .createQueryBuilder('orders')
      .innerJoin('orders.customer', 'customer')
      .leftJoin('orders.items', 'item')
      .select('orders.id', 'id')
      .addSelect('orders.orderNumber', 'orderNumber')
      .addSelect('orders.status', 'status')
      .addSelect('orders.createdAt', 'createdAt')
      .addSelect('customer.fullName', 'customerName')
      .addSelect('COALESCE(SUM(item.quantity), 0)', 'itemsCount')
      .addSelect(
        'COALESCE(SUM(COALESCE(item.unitPrice, 0) * item.quantity), 0)',
        'total',
      )
      .addSelect('MIN(item.currency)', 'currency')
      .groupBy('orders.id')
      .addGroupBy('customer.id')
      .orderBy('orders.createdAt', 'DESC')
      .addOrderBy('orders.id', 'DESC')
      .limit(5);

    this.applyOrderScope(qb, user, 'orders');

    return qb.getRawMany();
  }
}
