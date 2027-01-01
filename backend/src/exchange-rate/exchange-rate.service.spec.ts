import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';

import { ExchangeRateService } from './exchange-rate.service';

describe('ExchangeRateService', () => {
  let service: ExchangeRateService;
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
        ExchangeRateService,
        { provide: ConfigService, useValue: configService },
      ],
    }).compile();

    service = module.get<ExchangeRateService>(ExchangeRateService);
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('fetches live USD to ILS rate from open-er-api and caches it', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        result: 'success',
        rates: { ILS: 3.72 },
        time_last_update_utc: 'Mon, 28 Dec 2026 00:00:00 +0000',
      }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const first = await service.getRate('USD', 'ILS');
    const second = await service.getRate('USD', 'ILS');

    expect(first).toMatchObject({
      base: 'USD',
      target: 'ILS',
      rate: 3.72,
      source: 'open-er-api',
      isFallback: false,
    });
    expect(second.rate).toBe(3.72);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://open.er-api.com/v6/latest/USD',
    );
  });

  it('uses ExchangeRate-API v6 endpoint when API key is configured', async () => {
    configValues.EXCHANGE_RATE_API_KEY = 'secret-er-key';
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        result: 'success',
        conversion_rates: { ILS: 3.68 },
      }),
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const quote = await service.getRate('USD', 'ILS');

    expect(quote).toMatchObject({
      rate: 3.68,
      source: 'exchangerate-api-v6',
      isFallback: false,
    });
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://v6.exchangerate-api.com/v6/secret-er-key/latest/USD',
    );
  });

  it('falls back safely when external API request fails', async () => {
    configValues.EXCHANGE_RATE_FALLBACK_ILS = '3.70';
    global.fetch = jest
      .fn()
      .mockRejectedValue(new Error('Network down')) as unknown as typeof fetch;

    const quote = await service.getRate('USD', 'ILS');

    expect(quote).toMatchObject({
      base: 'USD',
      target: 'ILS',
      rate: 3.7,
      source: 'fallback',
      isFallback: true,
    });
  });

  it('converts amounts accurately and rejects unsupported currencies', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        result: 'success',
        rates: { ILS: 3.6 },
      }),
    }) as unknown as typeof fetch;

    const conversion = await service.convert(100, 'USD', 'ILS');
    expect(conversion).toMatchObject({
      amount: 100,
      convertedAmount: 360,
      from: 'USD',
      to: 'ILS',
      rate: 3.6,
    });

    await expect(service.getRate('EUR', 'ILS')).rejects.toThrow(
      BadRequestException,
    );
  });
});
