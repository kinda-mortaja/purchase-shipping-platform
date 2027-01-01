import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';

import { CloudNotificationsService } from './cloud-notifications.service';

describe('CloudNotificationsService', () => {
  let service: CloudNotificationsService;
  const configValues: Record<string, string | undefined> = {};

  const configService = {
    get: jest.fn((key: string) => configValues[key]),
  };

  const originalFetch = global.fetch;

  beforeEach(async () => {
    Object.keys(configValues).forEach((key) => delete configValues[key]);
    jest.resetAllMocks();
    configService.get.mockImplementation((key: string) => configValues[key]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CloudNotificationsService,
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    service = module.get<CloudNotificationsService>(CloudNotificationsService);
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('reports unconfigured status and skips dispatch gracefully', async () => {
    expect(service.getChannelStatus()).toEqual({
      telegramConfigured: false,
      resendConfigured: false,
      anyConfigured: false,
    });

    const results = await service.sendOrderStatusNotifications([
      {
        orderNumber: 'ORD-10',
        status: 'approved',
        customerEmail: 'buyer@test.com',
        customerName: 'Lina',
      },
    ]);

    expect(results).toEqual([
      expect.objectContaining({ channel: 'telegram', skipped: true, sent: false }),
      expect.objectContaining({ channel: 'resend', skipped: true, sent: false }),
    ]);
  });

  it('dispatches Telegram and Resend notifications with escaped HTML when configured', async () => {
    configValues.TELEGRAM_BOT_TOKEN = 'bot-token';
    configValues.TELEGRAM_CHAT_ID = '123456';
    configValues.RESEND_API_KEY = 're_test_key';
    configValues.RESEND_FROM_EMAIL = 'orders@example.com';

    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      text: async () => 'ok',
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    expect(service.getChannelStatus()).toEqual({
      telegramConfigured: true,
      resendConfigured: true,
      anyConfigured: true,
    });

    const results = await service.sendOrderStatusNotifications([
      {
        orderNumber: 'ORD-22',
        status: 'purchased',
        customerEmail: 'buyer@test.com',
        customerName: 'Noor <VIP>',
        note: 'Ready & packed',
      },
    ]);

    expect(results).toEqual([
      expect.objectContaining({ channel: 'telegram', sent: true, skipped: false }),
      expect.objectContaining({
        channel: 'resend',
        sent: true,
        skipped: false,
        recipient: 'buyer@test.com',
      }),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://api.telegram.org/botbot-token/sendMessage',
    );
    expect(fetchMock.mock.calls[1][0]).toBe('https://api.resend.com/emails');

    const emailBody = JSON.parse(fetchMock.mock.calls[1][1].body as string);
    expect(emailBody.html).toContain('Noor &lt;VIP&gt;');
    expect(emailBody.html).toContain('Ready &amp; packed');
  });

  it('returns failed delivery metadata instead of throwing when HTTP fails', async () => {
    configValues.TELEGRAM_BOT_TOKEN = 'bot-token';
    configValues.TELEGRAM_CHAT_ID = '123456';

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
      text: async () => 'Unauthorized',
    }) as unknown as typeof fetch;

    const results = await service.sendTestNotification({
      message: 'Ping',
    });

    expect(results).toEqual([
      expect.objectContaining({
        channel: 'telegram',
        sent: false,
        skipped: false,
        reason: 'HTTP 401: Unauthorized',
      }),
    ]);
  });
});
