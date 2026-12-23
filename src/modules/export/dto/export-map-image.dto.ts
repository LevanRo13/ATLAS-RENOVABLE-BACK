import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class ExportMapImageDto {
  @IsIn(['png', 'pdf'])
  format: 'png' | 'pdf';

  @IsOptional()
  @IsString()
  @MaxLength(150)
  title?: string;

  @IsOptional()
  @IsString()
  html?: string;

  @IsOptional()
  @IsInt()
  @Min(400)
  @Max(2400)
  width?: number;

  @IsOptional()
  @IsInt()
  @Min(300)
  @Max(1800)
  height?: number;
}
