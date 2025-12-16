import { Request } from "express";
import { Observable, of, tap } from "rxjs";

import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor, SetMetadata } from "@nestjs/common";
import { Reflector } from "@nestjs/core";

import { INVALIDATE_CACHE_KEY } from "@/common/decorators/cache-invalidation.decorator";
import { RedisService } from "@/shared/database/services/redis.service";
import { CacheKeyUtil } from "@/utils/cache-key.util";
import { CACHE } from "@/utils/constants";

export const CacheTTL = (ttl: number) => SetMetadata("cache-ttl", ttl);

export const NoCache = () => SetMetadata("no-cache", true);

@Injectable()
export class CacheInterceptor implements NestInterceptor {
  private readonly logger = new Logger(CacheInterceptor.name);

  constructor(
    private readonly redisService: RedisService,
    private readonly reflector: Reflector,
  ) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<any>> {
    const request = context.switchToHttp().getRequest<Request>();
    const { method, originalUrl, query, params } = request;

    if (method === "GET") {
      return this.handleGetRequest(request, context, next, originalUrl, query, params);
    }

    return this.handleNonGetRequest(request, context, next);
  }

  private async handleGetRequest(
    request: Request,
    context: ExecutionContext,
    next: CallHandler,
    originalUrl: string,
    query: any,
    params: any,
  ): Promise<Observable<any>> {
    const noCache = this.reflector.get<boolean>("no-cache", context.getHandler());
    if (noCache) {
      return next.handle();
    }

    const customTTL = this.reflector.get<number>("cache-ttl", context.getHandler());
    const ttl = customTTL || CACHE.DEFAULT_TTL;
    const cacheKey = CacheKeyUtil.generateCacheKey(originalUrl, query, params);

    try {
      const redis = this.redisService.getClient();
      const cachedData = await redis.get(cacheKey);

      if (cachedData) {
        this.logger.debug(`Cache HIT: ${cacheKey}`);
        return of(JSON.parse(cachedData));
      }

      this.logger.debug(`Cache MISS: ${cacheKey}`);

      return next.handle().pipe(
        tap(async (data) => {
          try {
            if (data) {
              await redis.setex(cacheKey, ttl, JSON.stringify(data));
              this.logger.debug(`Cached response for key: ${cacheKey} with TTL: ${ttl}s`);
            }
          } catch (error) {
            this.logger.error(`Failed to cache response for key ${cacheKey}:`, error);
          }
        }),
      );
    } catch (error) {
      this.logger.error(`Cache interceptor error for ${cacheKey}:`, error);
      return next.handle();
    }
  }

  private handleNonGetRequest(request: Request, context: ExecutionContext, next: CallHandler): Observable<any> {
    const patterns = this.reflector.get<string[]>(INVALIDATE_CACHE_KEY, context.getHandler());
    if (!patterns || patterns.length === 0) {
      return next.handle();
    }

    return next.handle().pipe(
      tap({
        next: async () => {
          try {
            await this.invalidateCache(patterns, request);
          } catch (error) {
            this.logger.error(`Cache invalidation failed:`, error);
          }
        },
      }),
    );
  }

  private async invalidateCache(patterns: string[], request: Request): Promise<void> {
    const redis = this.redisService.getClient();
    const baseUrl = request.originalUrl.split("?")[0];
    const routeParams = request.params;

    const allKeysToDelete = new Set<string>();

    for (const pattern of patterns) {
      const cacheKeyPattern = CacheKeyUtil.generateCacheKeyPattern(pattern, baseUrl, routeParams);
      const keys = await redis.keys(cacheKeyPattern);
      keys.forEach((key) => allKeysToDelete.add(key));
    }

    if (allKeysToDelete.size > 0) {
      await redis.del(...Array.from(allKeysToDelete));
      this.logger.debug(`Invalidated ${allKeysToDelete.size} cache key(s) matching ${patterns.length} pattern(s)`);
    }
  }
}
