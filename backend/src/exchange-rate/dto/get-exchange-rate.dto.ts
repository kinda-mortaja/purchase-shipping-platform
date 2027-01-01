import { Type } from 'class-transformer';
import { IsIn, IsNumber, IsOptional, Min } from 'class-validator';

export class GetExchangeRateDto {
  @IsOptional()
  @IsIn(['USD', 'ILS'])
  base: string = 'USD';

  @IsOptional()
  @IsIn(['USD', 'ILS'])
  target: string = 'ILS';

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  amount?: number;
}
