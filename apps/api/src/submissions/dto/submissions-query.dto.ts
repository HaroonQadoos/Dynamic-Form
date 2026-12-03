import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination.dto.js';

export class SubmissionsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Only submissions validated against this form version' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version?: number;
}
