export const EXCHANGE_RATE_PROVIDER = Symbol('EXCHANGE_RATE_PROVIDER');

export interface ExchangeRateQuote {
  base: string;
  target: string;
  rate: number;
  source: string;
  isFallback: boolean;
  updatedAt: string;
}

export interface ExchangeRateProvider {
  getRate(base?: string, target?: string): Promise<ExchangeRateQuote>;
  convert(
    amount: number,
    from: string,
    to: string,
  ): Promise<{
    amount: number;
    convertedAmount: number;
    from: string;
    to: string;
    rate: number;
    isFallback: boolean;
  }>;
}
