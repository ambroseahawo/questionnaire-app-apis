import { HttpStatus } from "@nestjs/common";
import { BaseException } from "./base.exception";
import { ErrorCode } from "./error-codes.enum";

export class RedisException extends BaseException {
  constructor(message: string, context?: Record<string, any>) {
    super(ErrorCode.REDIS_ERROR, message, HttpStatus.SERVICE_UNAVAILABLE, context);
  }
}
