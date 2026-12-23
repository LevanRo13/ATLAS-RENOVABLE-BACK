import { IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateMapDto {
  @IsOptional()
  @IsString()
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsObject()
  config?: Record<string, unknown>;

  @IsOptional()
  @IsString()
  thumbnail?: string;
}
