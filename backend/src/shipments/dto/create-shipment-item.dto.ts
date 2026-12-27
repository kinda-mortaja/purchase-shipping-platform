import {
  IsInt,
  IsPositive,
  Min,
} from 'class-validator';

export class CreateShipmentItemDto {
  @IsInt()
  @IsPositive()
  orderItemId: number;

  @IsInt()
  @Min(1)
  quantity: number;
}