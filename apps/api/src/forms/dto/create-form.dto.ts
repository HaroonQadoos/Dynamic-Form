import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateFormDto {
  @ApiProperty({ example: 'Customer feedback survey' })
  @Transform(trim)
  @IsString()
  @Length(1, 200)
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ description: 'URL slug; generated from the title when omitted', example: 'customer-feedback' })
  @IsOptional()
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { message: 'slug must be lowercase words joined by dashes' })
  @Length(3, 80)
  slug?: string;

  @ApiPropertyOptional({ description: 'Super admin only: false creates a patient form instead of a global template', default: true })
  @IsOptional()
  @IsBoolean()
  template?: boolean;
}
