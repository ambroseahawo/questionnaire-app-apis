import { Global, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";

import { DatabaseService } from "@/src/shared/database/services/database.service";
import { RedisService } from "@/src/shared/database/services/redis.service";

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    DatabaseService,
    RedisService,
    {
      provide: "REDIS_CLIENT",
      useFactory: (redisService: RedisService) => {
        return redisService.getClient();
      },
      inject: [RedisService],
    },
  ],
  exports: [DatabaseService, RedisService, "REDIS_CLIENT"],
})
export class DatabaseModule {}
