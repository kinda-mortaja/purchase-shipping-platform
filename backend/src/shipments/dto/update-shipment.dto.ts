import {
  IsDateString,
  IsEnum,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

import { ShipmentStatus } from '../entities/shipment.entity';

export class UpdateShipmentDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  trackingNumber?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  carrier?: string | null;

  @IsOptional()
  @IsEnum(ShipmentStatus)
  status?: ShipmentStatus;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  shippingCost?: number;

  @IsOptional()
  @IsIn(['USD', 'ILS'])
  currency?: string;

  @IsOptional()
  @IsDateString()
  shippedAt?: string | null;

  @IsOptional()
  @IsDateString()
  estimatedArrival?: string | null;

  @IsOptional()
  @IsDateString()
  deliveredAt?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;
}
