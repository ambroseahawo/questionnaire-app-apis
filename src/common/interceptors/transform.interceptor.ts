import { Observable } from "rxjs";
import { map } from "rxjs/operators";

import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from "@nestjs/common";

export interface Response<T> {
  statusCode: number;
  message?: string;
  data: T;
  timestamp: string;
}

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, Response<T>> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<Response<T>> {
    const response = context.switchToHttp().getResponse();
    const statusCode = response.statusCode || 200;

    return next.handle().pipe(
      map((data) => {
        // If data is already in the transformed format, return as is
        if (data && typeof data === "object" && "statusCode" in data && "timestamp" in data) {
          return data;
        }

        // Skip transformation for paginated responses (they already have their own structure)
        if (
          data &&
          typeof data === "object" &&
          ("items" in data || "data" in data) &&
          ("total" in data || "count" in data || "meta" in data)
        ) {
          return data;
        }

        // Transform to standard response format
        return {
          statusCode,
          data,
          timestamp: new Date().toISOString(),
        };
      }),
    );
  }
}
