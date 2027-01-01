import { ArrayMaxSize, ArrayNotEmpty, ArrayUnique, IsInt, Min } from 'class-validator';

export class BulkAssignOrdersDto {
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(1, { each: true })
  orderIds: number[];
}
