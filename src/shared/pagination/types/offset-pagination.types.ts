import { SQL } from "drizzle-orm";

export interface OffsetPaginationResult<T> {
  data: T[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    hasNext: boolean;
    hasPrevious: boolean;
    totalPages: number;
    currentPage: number;
  };
}

// Query builder interface for offset pagination
export interface PaginationQueryBuilder<T = any> {
  query: any; // Drizzle query object
  primaryTable: any; // Main table for offset pagination
  orderByField: string; // Field to order by (must exist in primary table)
  db?: any; // Database instance (required for count queries with joins)
  joinInfo?: Array<{ table: any; condition: SQL }>; // Join information for count queries
  resultType?: new () => T;
}
