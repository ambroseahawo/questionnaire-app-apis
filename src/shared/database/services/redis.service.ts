import Redis from "ioredis";

import { RedisException } from "@/common/exceptions";
import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis;
  private isInitialized = false;

  constructor(private readonly configService: ConfigService) {}

  private initializeClient(): void {
    if (this.isInitialized && this.client) {
      return;
    }

    const redisUrl = this.configService.get<string>("app.redisUrl");

    if (!redisUrl) {
      throw new RedisException("REDIS_URL is required but not provided");
    }

    try {
      // ioredis can parse redis:// URLs directly
      this.client = new Redis(redisUrl, {
        retryStrategy: (times: number) => {
          const delay = Math.min(times * 50, 2000);
          this.logger.warn(`Redis connection retry attempt ${times}, waiting ${delay}ms`);
          return delay;
        },
        maxRetriesPerRequest: 3,
        enableReadyCheck: true,
        enableOfflineQueue: false,
        connectTimeout: 10000,
        lazyConnect: false,
      });

      this.client.on("connect", () => {
        this.logger.log("Redis connection established");
      });

      this.client.on("ready", () => {
        this.logger.log("Redis client is ready");
      });

      this.client.on("error", (error: Error) => {
        this.logger.error("Redis connection error:", error);
      });

      this.client.on("close", () => {
        this.logger.warn("Redis connection closed");
      });

      this.client.on("reconnecting", () => {
        this.logger.log("Redis reconnecting...");
      });

      this.isInitialized = true;
    } catch (error) {
      this.logger.error("Failed to create Redis client:", error);
      throw error;
    }
  }

  onModuleInit() {
    this.initializeClient();
  }

  async onModuleDestroy() {
    if (this.client) {
      await this.client.quit();
      this.logger.log("Redis connection closed");
    }
  }

  getClient(): Redis {
    if (!this.isInitialized || !this.client) {
      this.initializeClient();
    }
    return this.client;
  }

  // Helper method to get connection options for BullMQ
  getConnectionOptions(): any {
    const redisUrl = this.configService.get<string>("app.redisUrl");

    if (!redisUrl) {
      throw new RedisException("REDIS_URL is required but not provided");
    }

    // Parse the URL to extract connection options
    try {
      const url = new URL(redisUrl);
      const options: any = {
        host: url.hostname,
        port: parseInt(url.port) || 6379,
      };

      // Extract username if present (e.g., redis://default:password@host:port)
      if (url.username) {
        // Some Redis providers use username as "default"
        // We don't need to set it separately as it's part of the auth
      }

      // Extract password if present
      if (url.password) {
        options.password = decodeURIComponent(url.password);
      }

      // Extract database number if present (e.g., redis://host:port/0)
      if (url.pathname && url.pathname.length > 1) {
        const db = parseInt(url.pathname.slice(1));
        if (!isNaN(db)) {
          options.db = db;
        }
      }

      // Check if TLS is required (rediss:// protocol indicates TLS)
      if (url.protocol === "rediss:") {
        options.tls = {};
      }

      return options;
    } catch (error) {
      this.logger.error("Failed to parse REDIS_URL:", error);
      throw new RedisException(`Invalid REDIS_URL format: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  }
}
