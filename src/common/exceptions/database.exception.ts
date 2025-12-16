import { HttpStatus } from "@nestjs/common";
import { BaseException } from "./base.exception";
import { ErrorCode } from "./error-codes.enum";

export class DatabaseException extends BaseException {
  constructor(message: string, context?: Record<string, any>) {
    super(ErrorCode.DATABASE_ERROR, message, HttpStatus.INTERNAL_SERVER_ERROR, context);
  }
}
