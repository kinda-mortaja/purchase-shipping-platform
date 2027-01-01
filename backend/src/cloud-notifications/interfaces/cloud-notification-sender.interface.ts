export const CLOUD_NOTIFICATION_SENDER = Symbol('CLOUD_NOTIFICATION_SENDER');

export interface OrderNotificationPayload {
  orderNumber: string;
  status: string;
  customerEmail?: string | null;
  customerName?: string | null;
  note?: string;
}

export interface ChannelDispatchResult {
  channel: 'telegram' | 'resend';
  sent: boolean;
  skipped: boolean;
  recipient?: string;
  reason?: string;
}

export interface CloudNotificationStatus {
  telegramConfigured: boolean;
  resendConfigured: boolean;
  anyConfigured: boolean;
}

export interface CloudNotificationSender {
  getChannelStatus(): CloudNotificationStatus;
  sendOrderStatusNotifications(
    orders: OrderNotificationPayload[],
  ): Promise<ChannelDispatchResult[]>;
  sendTestNotification(options: {
    email?: string;
    message?: string;
  }): Promise<ChannelDispatchResult[]>;
}
