import { Controller, Get, Inject, Query, UseGuards } from '@nestjs/common';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { GetExchangeRateDto } from './dto/get-exchange-rate.dto';
import {
  EXCHANGE_RATE_PROVIDER,
  type ExchangeRateProvider,
} from './interfaces/exchange-rate-provider.interface';

@UseGuards(JwtAuthGuard)
@Controller('exchange-rates')
export class ExchangeRateController {
  constructor(
    @Inject(EXCHANGE_RATE_PROVIDER)
    private readonly exchangeRateProvider: ExchangeRateProvider,
  ) {}

  @Get()
  async getRate(@Query() query: GetExchangeRateDto) {
    const quote = await this.exchangeRateProvider.getRate(
      query.base,
      query.target,
    );

    if (query.amount !== undefined) {
      const converted = await this.exchangeRateProvider.convert(
        query.amount,
        query.base,
        query.target,
      );
      return { ...quote, ...converted };
    }

    return quote;
  }
}
