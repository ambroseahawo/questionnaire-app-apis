import { HttpStatus } from "@nestjs/common";
import { BaseException } from "./base.exception";
import { ErrorCode } from "./error-codes.enum";

export class FileUploadException extends BaseException {
  constructor(message: string, context?: Record<string, any>) {
    super(ErrorCode.FILE_UPLOAD_ERROR, message, HttpStatus.BAD_REQUEST, context);
  }
}
