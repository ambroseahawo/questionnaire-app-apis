import { DatabaseException } from "@/common/exceptions";
import { BadRequestException, ConflictException, HttpException } from "@nestjs/common";

interface PostgresError extends Error {
  code?: string;
  constraint?: string;
  detail?: string;
  table?: string;
  column?: string;
}

export function mapDatabaseError(error: unknown, context?: Record<string, any>): HttpException {
  if (!(error instanceof Error)) {
    return new DatabaseException("Unknown database error", context);
  }

  const pgError = error as PostgresError;

  if (pgError.code) {
    switch (pgError.code) {
      case "23505":
        return new ConflictException("Resource already exists");
      case "23503":
        return new BadRequestException("Referenced resource does not exist");
      case "23502":
        return new BadRequestException("Required field is missing");
      case "23514":
        return new BadRequestException("Check constraint violation");
      case "42P01":
        return new DatabaseException("Database operation failed", { ...context, table: pgError.table });
      case "42703":
        return new DatabaseException("Database operation failed", { ...context, column: pgError.column });
      case "08000":
      case "08003":
      case "08006":
      case "08001":
        return new DatabaseException("Database connection error", context);
      case "40001":
        return new DatabaseException("Database transaction conflict", context);
      case "40P01":
        return new DatabaseException("Database deadlock detected", context);
      case "53300":
        return new DatabaseException("Database out of memory", context);
      case "54000":
        return new DatabaseException("Database program limit exceeded", context);
      default:
        return new DatabaseException("Database operation failed", {
          ...context,
          code: pgError.code,
          detail: pgError.detail,
          rawMessage: pgError.message,
        });
    }
  }

  if (error.message) {
    if (error.message.includes("timeout") || error.message.includes("connection")) {
      return new DatabaseException("Database connection timeout", context);
    }
  }

  return new DatabaseException("Database operation failed", { ...context, rawMessage: error.message });
}
