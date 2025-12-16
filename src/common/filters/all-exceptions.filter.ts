import { Request, Response } from "express";

import { BaseException, ErrorCode } from "@/common/exceptions";
import {
  ArgumentsHost,
  BadRequestException,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { HttpAdapterHost } from "@nestjs/core";

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  constructor(
    private readonly httpAdapterHost: HttpAdapterHost,
    private readonly configService: ConfigService,
  ) {}

  catch(exception: any, host: ArgumentsHost) {
    const { httpAdapter } = this.httpAdapterHost;
    const ctx = host.switchToHttp();
    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    const requestId = (request["requestId"] as string) || "unknown";
    const path = request.url;
    const method = request.method;

    // Silently handle favicon requests - browsers automatically request these
    if (path === "/favicon.ico" || path === "/api/v1/favicon.ico") {
      response.status(HttpStatus.NO_CONTENT).send();
      return;
    }
    const userId = request["user"]?.userId || null;
    const ip = request.headers["x-forwarded-for"]
      ? (Array.isArray(request.headers["x-forwarded-for"])
          ? request.headers["x-forwarded-for"][0]
          : request.headers["x-forwarded-for"]
        )
          .split(",")[0]
          .trim()
      : request.ip;

    const isProduction = this.configService.get<string>("NODE_ENV") === "production";

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const exceptionResponse = exception.getResponse();
      const message =
        typeof exceptionResponse === "string"
          ? exceptionResponse
          : (exceptionResponse as any)?.message || "An error occurred";

      let errorCode: ErrorCode = ErrorCode.INTERNAL_ERROR;
      let errors: any[] | undefined;

      if (exception instanceof BaseException) {
        errorCode = exception.errorCode;
      } else if (exception instanceof BadRequestException) {
        errorCode = ErrorCode.VALIDATION_ERROR;
        if (typeof exceptionResponse === "object" && (exceptionResponse as any).errors) {
          errors = (exceptionResponse as any).errors;
        }
      } else {
        switch (status) {
          case HttpStatus.UNAUTHORIZED:
            errorCode = ErrorCode.UNAUTHORIZED;
            break;
          case HttpStatus.FORBIDDEN:
            errorCode = ErrorCode.FORBIDDEN;
            break;
          case HttpStatus.NOT_FOUND:
            errorCode = ErrorCode.NOT_FOUND;
            break;
          case HttpStatus.CONFLICT:
            errorCode = ErrorCode.CONFLICT;
            break;
          case HttpStatus.BAD_REQUEST:
            errorCode = ErrorCode.BAD_REQUEST;
            break;
          default:
            errorCode = ErrorCode.INTERNAL_ERROR;
        }
      }

      const logContext = {
        requestId,
        status,
        errorCode,
        path,
        method,
        userId,
        ip,
        message: typeof message === "string" ? message : JSON.stringify(message),
      };

      this.logger.error(`Exception: ${JSON.stringify(logContext)}`, exception.stack);

      const responseBody: any = {
        statusCode: status,
        timestamp: new Date().toISOString(),
        error: errorCode,
        message: Array.isArray(message) ? message[0] : message,
        path,
        requestId,
      };

      if (errors) {
        responseBody.errors = errors;
      }

      if (!isProduction) {
        responseBody.stacktrace = exception.stack;
        if (exception instanceof BaseException && exception.context) {
          responseBody.context = exception.context;
        }
      }

      response.status(status).json(responseBody);
      return;
    }

    const httpStatus = HttpStatus.INTERNAL_SERVER_ERROR;
    const logContext = {
      requestId,
      status: httpStatus,
      errorCode: ErrorCode.INTERNAL_ERROR,
      path,
      method,
      userId,
      ip,
      message: exception?.message || "Unknown error",
    };

    this.logger.error(`Unhandled Exception: ${JSON.stringify(logContext)}`, exception?.stack);

    const responseBody: any = {
      statusCode: httpStatus,
      timestamp: new Date().toISOString(),
      error: ErrorCode.INTERNAL_ERROR,
      message: "Internal server error",
      path,
      requestId,
    };

    if (!isProduction && exception?.stack) {
      responseBody.stacktrace = exception.stack;
    }

    httpAdapter.reply(response, responseBody, httpStatus);
  }
}
