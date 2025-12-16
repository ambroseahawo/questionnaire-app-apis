import { Injectable } from "@nestjs/common";
import { SQL } from "drizzle-orm";

import { OffsetPaginationDto } from "@/shared/pagination/dto/offset-pagination.dto";
import { OffsetPagination } from "@/shared/pagination/services/offset-pagination";
import { OffsetPaginationResult, PaginationQueryBuilder } from "@/shared/pagination/types";

@Injectable()
export class OffsetPaginationService {
  async getPaginatedResults<T>(
    db: any,
    table: any,
    pagination: OffsetPaginationDto,
    additionalConditions: SQL[] = [],
  ): Promise<OffsetPaginationResult<T>> {
    const total = await OffsetPagination.getTotalCount(db, table, additionalConditions);
    let query = db.select().from(table);
    query = OffsetPagination.applyPagination(query, pagination, table, additionalConditions);
    const results = await query;
    return OffsetPagination.processPaginatedResults(results, total, pagination);
  }

  async getPaginatedResultsFromQuery<T>(
    queryBuilder: PaginationQueryBuilder<T>,
    pagination: OffsetPaginationDto,
    additionalConditions: SQL[] = [],
  ): Promise<OffsetPaginationResult<T>> {
    const { query, primaryTable, db, joinInfo } = queryBuilder;

    let total: number;
    if (db && joinInfo) {
      total = await OffsetPagination.getTotalCountFromQuery(db, primaryTable, joinInfo, additionalConditions);
    } else if (db) {
      total = await OffsetPagination.getTotalCount(db, primaryTable, additionalConditions);
    } else {
      throw new Error("Database instance (db) is required for pagination with joins");
    }

    const paginatedQuery = OffsetPagination.applyPaginationToExistingQuery(
      query,
      pagination,
      primaryTable,
      additionalConditions,
    );

    const results = await paginatedQuery;
    return OffsetPagination.processPaginatedResults(results, total, pagination);
  }

  applyPaginationToQuery(
    query: any,
    pagination: OffsetPaginationDto,
    primaryTable: any,
    additionalConditions: SQL[] = [],
  ): any {
    return OffsetPagination.applyPaginationToExistingQuery(query, pagination, primaryTable, additionalConditions);
  }

  combinePaginationWithFilters<T>(pagination: OffsetPaginationDto, existingFilters: T): OffsetPaginationDto & T {
    return {
      ...pagination,
      ...existingFilters,
    };
  }
}
