import { IsBoolean, IsIn, IsOptional } from 'class-validator';

export class UpdatePreferencesDto {
  @IsOptional()
  @IsIn(['USD', 'ILS'])
  currency?: 'USD' | 'ILS';

  @IsOptional()
  @IsIn(['ar', 'en'])
  language?: 'ar' | 'en';

  @IsOptional()
  @IsBoolean()
  compactTables?: boolean;
}
