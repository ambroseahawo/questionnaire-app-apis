import { HttpStatus } from "@nestjs/common";
import { BaseException } from "./base.exception";
import { ErrorCode } from "./error-codes.enum";

export class SessionException extends BaseException {
  constructor(message: string = "Invalid session", context?: Record<string, any>) {
    super(ErrorCode.SESSION_ERROR, message, HttpStatus.UNAUTHORIZED, context);
  }
}
