import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  ChannelDispatchResult,
  CloudNotificationSender,
  CloudNotificationStatus,
  OrderNotificationPayload,
} from './interfaces/cloud-notification-sender.interface';

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

@Injectable()
export class CloudNotificationsService implements CloudNotificationSender {
  private readonly logger = new Logger(CloudNotificationsService.name);

  constructor(private readonly configService: ConfigService) {}

  getChannelStatus(): CloudNotificationStatus {
    const telegramConfigured = Boolean(
      this.configService.get<string>('TELEGRAM_BOT_TOKEN') &&
        this.configService.get<string>('TELEGRAM_CHAT_ID'),
    );
    const resendConfigured = Boolean(
      this.configService.get<string>('RESEND_API_KEY') &&
        this.configService.get<string>('RESEND_FROM_EMAIL'),
    );

    return {
      telegramConfigured,
      resendConfigured,
      anyConfigured: telegramConfigured || resendConfigured,
    };
  }

  async sendOrderStatusNotifications(
    orders: OrderNotificationPayload[],
  ): Promise<ChannelDispatchResult[]> {
    if (orders.length === 0) {
      return [];
    }

    const results: ChannelDispatchResult[] = [];
    const summaryLines = orders.map((order) => {
      const readableStatus = order.status.replaceAll('_', ' ');
      const noteText = order.note ? ` (${order.note})` : '';
      return `• Order ${order.orderNumber} -> ${readableStatus}${noteText}`;
    });

    const telegramText = [
      'Batch Order Organizer - Status Update',
      ...summaryLines,
    ].join('\n');
    results.push(await this.sendTelegramMessage(telegramText));

    for (const order of orders) {
      if (!order.customerEmail) {
        continue;
      }

      const readableStatus = order.status.replaceAll('_', ' ');
      const safeOrderNumber = escapeHtml(order.orderNumber);
      const safeStatus = escapeHtml(readableStatus);
      const safeCustomer = escapeHtml(order.customerName ?? 'Customer');
      const safeNote = order.note
        ? `<p><strong>Note:</strong> ${escapeHtml(order.note)}</p>`
        : '';

      results.push(
        await this.sendResendEmail({
          to: order.customerEmail,
          subject: `Order ${order.orderNumber} is now ${readableStatus}`,
          html: `<p>Hello ${safeCustomer},</p><p>Your order <strong>${safeOrderNumber}</strong> status was updated to <strong>${safeStatus}</strong>.</p>${safeNote}`,
        }),
      );
    }

    return results;
  }

  async sendTestNotification(options: {
    email?: string;
    message?: string;
  }): Promise<ChannelDispatchResult[]> {
    const text =
      options.message?.trim() ||
      'Batch Order Organizer: cloud notification channel test.';
    const results: ChannelDispatchResult[] = [];

    results.push(await this.sendTelegramMessage(text));

    if (options.email) {
      results.push(
        await this.sendResendEmail({
          to: options.email,
          subject: 'Batch Order Organizer - Notification Test',
          html: `<p>${escapeHtml(text)}</p>`,
        }),
      );
    }

    return results;
  }

  private async sendTelegramMessage(
    text: string,
  ): Promise<ChannelDispatchResult> {
    const token = this.configService.get<string>('TELEGRAM_BOT_TOKEN');
    const chatId = this.configService.get<string>('TELEGRAM_CHAT_ID');

    if (!token || !chatId) {
      return {
        channel: 'telegram',
        sent: false,
        skipped: true,
        reason: 'TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is not configured',
      };
    }

    try {
      const response = await fetch(
        `https://api.telegram.org/bot${token}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text,
          }),
          signal: AbortSignal.timeout(5000),
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }

      return {
        channel: 'telegram',
        sent: true,
        skipped: false,
        recipient: chatId,
      };
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Telegram dispatch failed: ${reason}`);
      return {
        channel: 'telegram',
        sent: false,
        skipped: false,
        recipient: chatId,
        reason,
      };
    }
  }

  private async sendResendEmail(params: {
    to: string;
    subject: string;
    html: string;
  }): Promise<ChannelDispatchResult> {
    const apiKey = this.configService.get<string>('RESEND_API_KEY');
    const from = this.configService.get<string>('RESEND_FROM_EMAIL');

    if (!apiKey || !from) {
      return {
        channel: 'resend',
        sent: false,
        skipped: true,
        recipient: params.to,
        reason: 'RESEND_API_KEY or RESEND_FROM_EMAIL is not configured',
      };
    }

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          from,
          to: [params.to],
          subject: params.subject,
          html: params.html,
        }),
        signal: AbortSignal.timeout(5000),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }

      return {
        channel: 'resend',
        sent: true,
        skipped: false,
        recipient: params.to,
      };
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Resend email dispatch failed: ${reason}`);
      return {
        channel: 'resend',
        sent: false,
        skipped: false,
        recipient: params.to,
        reason,
      };
    }
  }
}
