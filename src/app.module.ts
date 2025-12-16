import { MiddlewareConsumer, Module, NestModule } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule, ThrottlerModuleOptions } from "@nestjs/throttler";

import { CorsMiddleware } from "@/common/middleware/cors.middleware";
import { RequestIdMiddleware } from "@/common/middleware/request-id.middleware";
import { DatabaseModule } from "@/shared/database/database.module";
import { PaginationModule } from "@/shared/pagination/pagination.module";

import appConfig from "@/config/env.config";
import { validate } from "@/config/env.validation";
import { RATE_LIMIT } from "@/utils/constants";

import { AuthModule } from "@/modules/auth/auth.module";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate, load: [appConfig] }),
    ThrottlerModule.forRootAsync({
      useFactory: (): ThrottlerModuleOptions => ({
        throttlers: [
          {
            ttl: RATE_LIMIT.DEFAULT_TTL,
            limit: RATE_LIMIT.DEFAULT_LIMIT,
          },
        ],
      }),
    }),
    DatabaseModule,
    PaginationModule,
    AuthModule
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
  controllers: [],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestIdMiddleware, CorsMiddleware).forRoutes("*path");
  }
}
