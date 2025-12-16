import { and, asc, desc, sql, SQL } from "drizzle-orm";

import { OffsetPaginationDto } from "@/shared/pagination/dto/offset-pagination.dto";
import { OffsetPaginationResult } from "@/shared/pagination/types";
import { PAGINATION } from "@/utils/constants";

export class OffsetPagination {
  static normalizePagination(pagination: OffsetPaginationDto): { limit: number; offset: number } {
    const limit = pagination.limit ?? PAGINATION.DEFAULT_OFFSET_LIMIT;
    let offset = pagination.offset ?? 0;

    if (pagination.page !== undefined && pagination.page !== null) {
      offset = (pagination.page - 1) * limit;
    }

    return { limit, offset };
  }

  static applyPagination<T>(query: any, pagination: OffsetPaginationDto, table: any, additionalConditions: SQL[] = []) {
    const { limit, offset } = this.normalizePagination(pagination);
    const { orderBy = PAGINATION.DEFAULT_ORDER_BY, orderDirection = PAGINATION.DEFAULT_ORDER_DIRECTION } = pagination;

    if (additionalConditions.length > 0) {
      query = query.where(additionalConditions.length === 1 ? additionalConditions[0] : and(...additionalConditions));
    }

    const orderByField = table[orderBy];
    if (!orderByField) {
      throw new Error(`Invalid order by field: ${orderBy}`);
    }

    if (orderDirection === "desc") {
      query = query.orderBy(desc(orderByField), desc(table.id));
    } else {
      query = query.orderBy(asc(orderByField), asc(table.id));
    }

    query = query.offset(offset).limit(limit);
    return query;
  }

  static applyPaginationToExistingQuery(
    query: any,
    pagination: OffsetPaginationDto,
    primaryTable: any,
    additionalConditions: SQL[] = [],
  ): any {
    const { limit, offset } = this.normalizePagination(pagination);
    const { orderBy = PAGINATION.DEFAULT_ORDER_BY, orderDirection = PAGINATION.DEFAULT_ORDER_DIRECTION } = pagination;

    if (additionalConditions.length > 0) {
      query = query.where(additionalConditions.length === 1 ? additionalConditions[0] : and(...additionalConditions));
    }

    const orderByField = primaryTable[orderBy];
    if (!orderByField) {
      throw new Error(`Invalid order by field in primary table: ${orderBy}`);
    }

    if (orderDirection === "desc") {
      query = query.orderBy(desc(orderByField), desc(primaryTable.id));
    } else {
      query = query.orderBy(asc(orderByField), asc(primaryTable.id));
    }

    query = query.offset(offset).limit(limit);
    return query;
  }

  static processPaginatedResults<T>(
    results: T[],
    total: number,
    pagination: OffsetPaginationDto,
  ): OffsetPaginationResult<T> {
    const { limit, offset } = this.normalizePagination(pagination);

    const totalPages = Math.ceil(total / limit);
    const currentPage = Math.floor(offset / limit) + 1;
    const hasNext = offset + limit < total;
    const hasPrevious = offset > 0;

    return {
      data: results,
      pagination: {
        total,
        limit,
        offset,
        hasNext,
        hasPrevious,
        totalPages,
        currentPage,
      },
    };
  }

  static async getTotalCount(db: any, table: any, additionalConditions: SQL[] = []): Promise<number> {
    let countQuery = db.select({ count: sql`count(*)` }).from(table);

    if (additionalConditions.length > 0) {
      countQuery = countQuery.where(
        additionalConditions.length === 1 ? additionalConditions[0] : and(...additionalConditions),
      );
    }

    const result = await countQuery;
    return Number(result[0]?.count || 0);
  }

  static async getTotalCountFromQuery(
    db: any,
    primaryTable: any,
    joinInfo: { table: any; condition: SQL }[],
    additionalConditions: SQL[] = [],
  ): Promise<number> {
    let countQuery = db.select({ count: sql`count(*)` }).from(primaryTable);

    for (const join of joinInfo) {
      countQuery = countQuery.innerJoin(join.table, join.condition);
    }

    if (additionalConditions.length > 0) {
      countQuery = countQuery.where(
        additionalConditions.length === 1 ? additionalConditions[0] : and(...additionalConditions),
      );
    }

    const result = await countQuery;
    return Number(result[0]?.count || 0);
  }
}
