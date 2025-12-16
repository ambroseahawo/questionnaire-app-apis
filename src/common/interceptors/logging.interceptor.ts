import { Request, Response } from "express";
import { Observable } from "rxjs";
import { tap } from "rxjs/operators";

import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name);

  constructor(private readonly configService: ConfigService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();
    const { method, originalUrl, ip, headers } = request;
    const userAgent = headers["user-agent"] || "";
    const startTime = Date.now();

    // Log incoming request
    this.logger.log(`Incoming Request: ${method} ${originalUrl} - IP: ${ip} - User-Agent: ${userAgent}`);

    return next.handle().pipe(
      tap({
        next: (data) => {
          const duration = Date.now() - startTime;
          const statusCode = response.statusCode;
          const isProduction = this.configService.get<string>("NODE_ENV") === "production";

          // Log successful response
          this.logger.log(
            `Outgoing Response: ${method} ${originalUrl} - Status: ${statusCode} - Duration: ${duration}ms`,
          );

          // Log response data in development (be careful with sensitive data)
          if (!isProduction && data) {
            const dataPreview = this.sanitizeDataForLogging(data);
            this.logger.debug(`Response Data: ${JSON.stringify(dataPreview)}`);
          }
        },
        error: (error) => {
          const duration = Date.now() - startTime;
          const statusCode = error?.status || response.statusCode || 500;

          // Log error response
          this.logger.error(
            `Error Response: ${method} ${originalUrl} - Status: ${statusCode} - Duration: ${duration}ms - Error: ${error?.message || "Unknown error"}`,
          );
        },
      }),
    );
  }

  /**
   * Sanitize sensitive data before logging
   */
  private sanitizeDataForLogging(data: any): any {
    if (!data || typeof data !== "object") {
      return data;
    }

    const sensitiveKeys = ["password", "token", "secret", "authorization", "apiKey"];
    const sanitized = Array.isArray(data) ? [...data] : { ...data };

    for (const key in sanitized) {
      if (sensitiveKeys.some((sk) => key.toLowerCase().includes(sk))) {
        sanitized[key] = "[REDACTED]";
      } else if (typeof sanitized[key] === "object" && sanitized[key] !== null) {
        sanitized[key] = this.sanitizeDataForLogging(sanitized[key]);
      }
    }

    return sanitized;
  }
}
