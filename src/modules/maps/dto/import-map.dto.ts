import { IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

export class ImportMapDto {
  @IsOptional()
  @IsString()
  format?: string;

  @IsOptional()
  @IsString()
  version?: string;

  @IsOptional()
  @IsString()
  exportedAt?: string;

  @IsString()
  @MaxLength(150)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsObject()
  config: Record<string, unknown>;
}
