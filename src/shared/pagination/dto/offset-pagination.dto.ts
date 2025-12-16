import { Transform } from "class-transformer";
import { IsOptional, IsPositive, IsString, Max, Min } from "class-validator";

import { PAGINATION } from "@/utils/constants";

export class OffsetPaginationDto {
  @IsOptional()
  @Transform(({ value }) => parseInt(value))
  @IsPositive()
  @Min(PAGINATION.DEFAULT_OFFSET_LIMIT)
  @Max(PAGINATION.MAX_LIMIT)
  limit?: number = PAGINATION.DEFAULT_OFFSET_LIMIT;

  @IsOptional()
  @Transform(({ value }) => parseInt(value))
  @Min(0)
  offset?: number = 0;

  @IsOptional()
  @Transform(({ value }) => parseInt(value))
  @IsPositive()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @IsString()
  orderBy?: string = PAGINATION.DEFAULT_ORDER_BY;

  @IsOptional()
  @IsString()
  orderDirection?: "asc" | "desc" = PAGINATION.DEFAULT_ORDER_DIRECTION;
}
