import { and, eq, isNotNull, isNull, lt } from "drizzle-orm";
import { drizzle, NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import * as schema from "@/schema";
import { AppConfig } from "@/src/config/env.config";
import { DB_MAX_ATTEMPTS, DB_RETRY_DELAY } from "@/utils/constants";
import { mapDatabaseError } from "@/utils/helpers/database-error-mapper";
import { getDatabaseUrl } from "@/utils/helpers/db-connection";

export type Database = NodePgDatabase<typeof schema> & { $client: Pool };

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private pool: Pool;
  public db: Database;

  constructor(private readonly configService: ConfigService) {
    const appConfig: AppConfig = this.configService.getOrThrow("app");
    const dbLogging = appConfig.database.logging ?? false;

    const isLocalhost = appConfig.database.host === "localhost" || appConfig.database.host === "127.0.0.1";
    const isDevelopment = appConfig.nodeEnv === "development";

    const databaseUrl = getDatabaseUrl({
      dbUrl: appConfig.database.url,
      username: appConfig.database.username,
      password: appConfig.database.password,
      host: appConfig.database.host,
      port: appConfig.database.port,
      database: appConfig.database.name,
    });

    this.pool = new Pool({
      connectionString: databaseUrl,
      max: 10,
      min: 2,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
      allowExitOnIdle: false,
      ...(isLocalhost || isDevelopment
        ? {}
        : {
            ssl: {
              rejectUnauthorized: false,
            },
          }),
    });

    this.db = Object.assign(
      drizzle(this.pool, {
        schema,
        logger: dbLogging,
      }),
      { $client: this.pool },
    );

    this.pool.on("connect", () => {
      this.logger.log(`New client connected to database (total: ${this.pool.totalCount})`);
    });

    this.pool.on("acquire", () => {
      this.logger.debug(`Client acquired from pool (idle: ${this.pool.idleCount})`);
    });

    this.pool.on("remove", () => {
      this.logger.log(`Client removed from pool (total: ${this.pool.totalCount})`);
    });

    this.pool.on("error", (err) => {
      this.logger.error("Unexpected error on idle client", err);
    });
  }

  async onModuleInit() {
    const maxAttempts = DB_MAX_ATTEMPTS;
    const retryDelayMs = DB_RETRY_DELAY;
    const healthCheckRetries = DB_MAX_ATTEMPTS;
    const healthCheckDelayMs = DB_RETRY_DELAY;
    let retryCount = 0;

    while (retryCount < maxAttempts) {
      try {
        this.logger.log(`Attempting database connection (attempt ${retryCount + 1}/${maxAttempts})`);

        const client = await this.pool.connect();
        await client.query("SELECT 1");
        client.release();

        this.logger.log("Database connection established");

        const health = await this.checkHealthWithRetry(healthCheckRetries, healthCheckDelayMs);
        if (health.status !== "ok") {
          this.logger.error(`Database health check failed: ${health.details || "Unknown error"}`);
          throw new Error(`Database health check failed: ${health.details || "Unknown error"}`);
        }
        this.logger.log("Database health check passed");

        return;
      } catch (error) {
        retryCount++;

        const errorMessage = error instanceof Error ? error.message : "Unknown error";

        if (retryCount >= maxAttempts) {
          this.logger.error(
            `Database connection failed after ${maxAttempts} attempts. Final error: ${errorMessage}`,
            error,
          );
          throw new Error(`Database connection failed after ${maxAttempts} attempts: ${errorMessage}`);
        }

        this.logger.warn(
          `Database connection attempt ${retryCount} failed: ${errorMessage}. Retrying in ${retryDelayMs}ms...`,
        );
        await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
      }
    }
  }

  async onModuleDestroy() {
    try {
      await this.pool.end();
      this.logger.log("Database connection closed gracefully");
    } catch (error) {
      this.logger.error("Error closing database connection", error);
    }
  }

  async executeWithRetry<T>(
    operationFn: () => Promise<T>,
    maxAttempts = DB_MAX_ATTEMPTS,
    delayMs = DB_RETRY_DELAY,
  ): Promise<T> {
    let retryCount = 0;

    while (retryCount < maxAttempts) {
      try {
        return await operationFn();
      } catch (error) {
        retryCount++;
        if (retryCount >= maxAttempts) {
          throw mapDatabaseError(error, { retryCount, maxAttempts });
        }
        this.logger.warn(
          `Database operation failed (attempt ${retryCount}/${maxAttempts}), retrying in ${delayMs}ms...`,
          error,
        );
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }

    throw mapDatabaseError(new Error("Max database operation retries reached"), { maxAttempts });
  }

  async transactionWithRetry<T>(
    transactionFn: (db: any) => Promise<T>,
    maxAttempts = DB_MAX_ATTEMPTS,
    delayMs = DB_RETRY_DELAY,
  ): Promise<T> {
    return this.executeWithRetry(() => this.db.transaction(transactionFn), maxAttempts, delayMs);
  }

  async checkHealth(): Promise<{ status: string; details?: string }> {
    const client = await this.pool.connect();
    try {
      await client.query("SELECT 1");
      return { status: "ok" };
    } catch (error) {
      return {
        status: "error",
        details: error instanceof Error ? error.message : "Unknown database error",
      };
    } finally {
      client.release();
    }
  }

  async checkHealthWithRetry(
    maxAttempts = DB_MAX_ATTEMPTS,
    retryDelayMs = DB_RETRY_DELAY,
  ): Promise<{ status: string; details?: string }> {
    let retryCount = 0;

    while (retryCount < maxAttempts) {
      const health = await this.checkHealth();
      if (health.status === "ok") {
        return health;
      }

      retryCount++;
      if (retryCount >= maxAttempts) {
        return health;
      }

      this.logger.warn(`Health check attempt ${retryCount} failed, retrying in ${retryDelayMs}ms...`);
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    }

    return {
      status: "error",
      details: "Health check failed after all retry attempts",
    };
  }

  async getStats() {
    const client = await this.pool.connect();
    try {
      const result = await client.query(`
        SELECT 
          count(*) as total_connections,
          count(*) FILTER (WHERE state = 'active') as active_connections,
          count(*) FILTER (WHERE state = 'idle') as idle_connections
        FROM pg_stat_activity 
        WHERE datname = current_database()
      `);
      return result.rows[0];
    } finally {
      client.release();
    }
  }

  getPoolMetrics() {
    return {
      total: this.pool.totalCount,
      idle: this.pool.idleCount,
      waiting: this.pool.waitingCount,
    };
  }

  async softDelete<T>(table: any, id: string): Promise<void> {
    await this.transactionWithRetry(async (tx) => {
      await tx
        .update(table)
        .set({
          deletedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(table.id, id));
    });
  }

  async hardDelete<T>(table: any, id: string): Promise<void> {
    await this.transactionWithRetry(async (tx) => {
      await tx.delete(table).where(eq(table.id, id));
    });
  }

  async restore<T>(table: any, id: string): Promise<void> {
    await this.transactionWithRetry(async (tx) => {
      await tx
        .update(table)
        .set({
          deletedAt: null,
          updatedAt: new Date(),
        })
        .where(eq(table.id, id));
    });
  }

  async findActive<T>(table: any): Promise<T[]> {
    return await this.db.select().from(table).where(isNull(table.deletedAt));
  }

  async findActiveById<T>(table: any, id: string): Promise<T | undefined> {
    const results = await this.db
      .select()
      .from(table)
      .where(and(eq(table.id, id), isNull(table.deletedAt)))
      .limit(1);

    return results[0];
  }

  async findAllIncludingDeleted<T>(table: any): Promise<T[]> {
    return await this.db.select().from(table);
  }

  async findDeleted<T>(table: any): Promise<T[]> {
    return await this.db.select().from(table).where(isNotNull(table.deletedAt));
  }

  async purgeSoftDeleted(table: any, olderThanDays: number = 30): Promise<{ deletedCount: number }> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

    const result = await this.db.delete(table).where(and(isNotNull(table.deletedAt), lt(table.deletedAt, cutoffDate)));

    return { deletedCount: result.rowCount || 0 };
  }
}
