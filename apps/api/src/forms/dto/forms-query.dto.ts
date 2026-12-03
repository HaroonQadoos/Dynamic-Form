import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/pagination.dto.js';
import type { ListScope } from '../forms.service.js';

const SCOPES: ListScope[] = ['mine', 'templates', 'doctors'];

export class FormsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: SCOPES, default: 'mine' })
  @IsOptional()
  @IsIn(SCOPES)
  scope: ListScope = 'mine';
}
