import { HttpException, HttpStatus } from "@nestjs/common";
import { ErrorCode } from "./error-codes.enum";

export class BaseException extends HttpException {
  constructor(
    public readonly errorCode: ErrorCode,
    message: string | object,
    statusCode: HttpStatus,
    public readonly context?: Record<string, any>,
  ) {
    super(message, statusCode);
  }
}
