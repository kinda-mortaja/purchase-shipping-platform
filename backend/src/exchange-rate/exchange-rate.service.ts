import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import {
  ExchangeRateProvider,
  ExchangeRateQuote,
} from './interfaces/exchange-rate-provider.interface';

interface CachedRates {
  rates: Record<string, number>;
  source: string;
  updatedAt: string;
  expiresAt: number;
}

const SUPPORTED_CURRENCIES = ['USD', 'ILS'] as const;
const DEFAULT_FALLBACK_USD_TO_ILS = 3.65;
const DEFAULT_CACHE_TTL_MS = 60 * 60 * 1000;

@Injectable()
export class ExchangeRateService implements ExchangeRateProvider {
  private readonly logger = new Logger(ExchangeRateService.name);
  private readonly cache = new Map<string, CachedRates>();

  constructor(private readonly configService: ConfigService) {}

  async getRate(base = 'USD', target = 'ILS'): Promise<ExchangeRateQuote> {
    const normalizedBase = base.toUpperCase();
    const normalizedTarget = target.toUpperCase();

    this.ensureSupportedCurrency(normalizedBase);
    this.ensureSupportedCurrency(normalizedTarget);

    if (normalizedBase === normalizedTarget) {
      return {
        base: normalizedBase,
        target: normalizedTarget,
        rate: 1,
        source: 'identity',
        isFallback: false,
        updatedAt: new Date().toISOString(),
      };
    }

    const cached = this.cache.get(normalizedBase);
    if (cached && cached.expiresAt > Date.now()) {
      const rate = cached.rates[normalizedTarget];
      if (typeof rate === 'number' && rate > 0) {
        return {
          base: normalizedBase,
          target: normalizedTarget,
          rate,
          source: cached.source,
          isFallback: false,
          updatedAt: cached.updatedAt,
        };
      }
    }

    try {
      const fetched = await this.fetchLiveRates(normalizedBase);
      const rate = fetched.rates[normalizedTarget];

      if (typeof rate !== 'number' || rate <= 0) {
        throw new Error(`Missing rate for ${normalizedTarget}`);
      }

      const ttlMs = Number(
        this.configService.get<string>('EXCHANGE_RATE_CACHE_TTL_MS') ??
          DEFAULT_CACHE_TTL_MS,
      );

      this.cache.set(normalizedBase, {
        ...fetched,
        expiresAt: Date.now() + (Number.isFinite(ttlMs) ? ttlMs : DEFAULT_CACHE_TTL_MS),
      });

      return {
        base: normalizedBase,
        target: normalizedTarget,
        rate,
        source: fetched.source,
        isFallback: false,
        updatedAt: fetched.updatedAt,
      };
    } catch (error) {
      this.logger.warn(
        `Failed to fetch live exchange rate ${normalizedBase}->${normalizedTarget}, using fallback: ${error instanceof Error ? error.message : String(error)}`,
      );

      return {
        base: normalizedBase,
        target: normalizedTarget,
        rate: this.getFallbackRate(normalizedBase, normalizedTarget),
        source: 'fallback',
        isFallback: true,
        updatedAt: new Date().toISOString(),
      };
    }
  }

  async convert(amount: number, from: string, to: string) {
    const quote = await this.getRate(from, to);
    const convertedAmount = Number((amount * quote.rate).toFixed(2));

    return {
      amount,
      convertedAmount,
      from: quote.base,
      to: quote.target,
      rate: quote.rate,
      isFallback: quote.isFallback,
    };
  }

  private ensureSupportedCurrency(currency: string) {
    if (!SUPPORTED_CURRENCIES.includes(currency as (typeof SUPPORTED_CURRENCIES)[number])) {
      throw new BadRequestException(`Unsupported currency: ${currency}`);
    }
  }

  private async fetchLiveRates(base: string): Promise<{
    rates: Record<string, number>;
    source: string;
    updatedAt: string;
  }> {
    const apiKey = this.configService.get<string>('EXCHANGE_RATE_API_KEY');
    const url = apiKey
      ? `https://v6.exchangerate-api.com/v6/${apiKey}/latest/${base}`
      : `https://open.er-api.com/v6/latest/${base}`;
    const source = apiKey ? 'exchangerate-api-v6' : 'open-er-api';

    const response = await fetch(url, {
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      throw new Error(`ExchangeRate API returned HTTP ${response.status}`);
    }

    const payload = (await response.json()) as {
      result?: string;
      conversion_rates?: Record<string, number>;
      rates?: Record<string, number>;
      time_last_update_utc?: string;
    };

    if (payload.result && payload.result !== 'success') {
      throw new Error(`ExchangeRate API error result: ${payload.result}`);
    }

    const rates = payload.conversion_rates ?? payload.rates;
    if (!rates) {
      throw new Error('ExchangeRate API response did not include rates');
    }

    return {
      rates,
      source,
      updatedAt: payload.time_last_update_utc ?? new Date().toISOString(),
    };
  }

  private getFallbackRate(base: string, target: string): number {
    const configured = Number(
      this.configService.get<string>('EXCHANGE_RATE_FALLBACK_ILS') ??
        DEFAULT_FALLBACK_USD_TO_ILS,
    );
    const usdToIls =
      Number.isFinite(configured) && configured > 0
        ? configured
        : DEFAULT_FALLBACK_USD_TO_ILS;

    if (base === 'USD' && target === 'ILS') {
      return usdToIls;
    }
    if (base === 'ILS' && target === 'USD') {
      return Number((1 / usdToIls).toFixed(6));
    }
    return 1;
  }
}
