import { IsInt, Min } from 'class-validator';

export class AssignOrderDto {
  @IsInt()
  @Min(1)
  agentId: number;
}
