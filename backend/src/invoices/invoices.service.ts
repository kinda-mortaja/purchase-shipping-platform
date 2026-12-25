import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';

import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { AuthUser } from '../common/auth-user';
import { PaginationDto } from '../common/dto/pagination.dto/pagination.dto';
import { Order } from '../orders/entities/order.entity';
import { ShipmentItem } from '../shipments/entities/shipment-item.entity';
import { ShipmentStatus } from '../shipments/entities/shipment.entity';
import { UserRole } from '../users/entities/user.entity';
import { CalculateInvoiceDto } from './dto/calculate-invoice.dto/calculate-invoice.dto';
import { Invoice, PaymentStatus } from './entities/invoice.entity';

const toCents = (amount: number | null) => Math.round(Number(amount) * 100);

@Injectable()
export class InvoicesService {
  constructor(
    @InjectRepository(Invoice)
    private readonly invoiceRepository: Repository<Invoice>,

    @InjectRepository(Order)
    private readonly orderRepository: Repository<Order>,

    @InjectRepository(ShipmentItem)
    private readonly shipmentItemRepository: Repository<ShipmentItem>,

    private readonly activityLogsService: ActivityLogsService,
  ) {}

  async calculate(calculateInvoiceDto: CalculateInvoiceDto, user: AuthUser) {
    if (user.role === UserRole.CUSTOMER) {
      throw new ForbiddenException('Customers cannot calculate invoices');
    }

    const { orderId, commissionRate, otherFees = 0 } = calculateInvoiceDto;

    const order = await this.orderRepository.findOne({
      where: { id: orderId },
      relations: { items: true },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (order.items.length === 0) {
      throw new BadRequestException('This order has no items');
    }

    if (order.items.some((item) => item.unitPrice === null)) {
      throw new BadRequestException('All items must have a price first');
    }

    const shipmentItems = await this.shipmentItemRepository.find({
      where: {
        orderItem: { order: { id: orderId } },
        shipment: { status: Not(ShipmentStatus.CANCELLED) },
      },
      relations: { shipment: true },
    });
    const shipments = new Map(
      shipmentItems.map(({ shipment }) => [shipment.id, shipment]),
    );

    const currency = order.items[0].currency;
    const prices = [...order.items, ...shipments.values()];

    if (prices.some((price) => price.currency !== currency)) {
      throw new BadRequestException(
        'The items and the shipment must use the same currency',
      );
    }

    const subtotal = order.items.reduce(
      (sum, item) => sum + toCents(item.unitPrice) * item.quantity,
      0,
    );
    const commission = Math.round((subtotal * toCents(commissionRate)) / 10000);
    const shipping = [...shipments.values()].reduce(
      (sum, shipment) => sum + toCents(shipment.shippingCost),
      0,
    );
    const total = subtotal + commission + shipping + toCents(otherFees);

    return {
      orderId,
      orderNumber: order.orderNumber,
      items: order.items,
      commissionRate,
      subtotal: subtotal / 100,
      commissionAmount: commission / 100,
      shippingAmount: shipping / 100,
      otherFees,
      totalAmount: total / 100,
      currency,
    };
  }

  async save(calculateInvoiceDto: CalculateInvoiceDto, user: AuthUser) {
    const result = await this.calculate(calculateInvoiceDto, user);

    const existingInvoice = await this.invoiceRepository.findOne({
      where: { order: { id: result.orderId } },
    });

    if (
      existingInvoice &&
      existingInvoice.paymentStatus !== PaymentStatus.UNPAID
    ) {
      throw new ConflictException(
        'This invoice has a payment and cannot be changed',
      );
    }

    const invoice = await this.invoiceRepository.save({
      id: existingInvoice?.id,
      invoiceNumber: `INV-${String(result.orderId).padStart(5, '0')}`,
      order: { id: result.orderId },
      subtotal: result.subtotal,
      commissionAmount: result.commissionAmount,
      shippingAmount: result.shippingAmount,
      otherFees: result.otherFees,
      totalAmount: result.totalAmount,
      currency: result.currency,
      issuedAt: new Date(),
    });

    await this.activityLogsService.create(
      user,
      'invoice_saved',
      `Saved invoice ${invoice.invoiceNumber} for order ${result.orderNumber}`,
    );

    return { message: 'Invoice saved successfully', invoice };
  }

  async findAll({ page, limit }: PaginationDto, user: AuthUser) {
    const [data, total] = await this.invoiceRepository.findAndCount({
      where: this.ownedBy(user),
      relations: { order: { customer: true } },
      order: { createdAt: 'DESC', id: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return { data, total, page, limit };
  }

  async findOne(id: number, user: AuthUser) {
    const invoice = await this.invoiceRepository.findOne({
      where: { id, ...this.ownedBy(user) },
      relations: { order: { customer: true, items: true } },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    return invoice;
  }

  private ownedBy(user: AuthUser) {
    return user.role === UserRole.CUSTOMER
      ? { order: { customer: { id: user.id } } }
      : {};
  }
}
