require("module-alias/register");

import { BadRequestException, Logger, ValidationPipe } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { HttpAdapterHost, NestFactory, Reflector } from "@nestjs/core";
import { SwaggerModule } from "@nestjs/swagger";
import * as fs from "fs";
import * as yaml from "js-yaml";
import * as path from "path";
const cookieParser = require("cookie-parser");

import { RedisService } from "@/shared/database/services/redis.service";
import { AppModule } from "@/src/app.module";
import { AllExceptionsFilter } from "@/src/common/filters/all-exceptions.filter";
import { CacheInterceptor } from "@/src/common/interceptors/cache.interceptor";
import { LoggingInterceptor } from "@/src/common/interceptors/logging.interceptor";
import { TransformInterceptor } from "@/src/common/interceptors/transform.interceptor";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(cookieParser());

  const configService = app.get(ConfigService);
  const nodeEnv = configService.get<string>("app.nodeEnv");
  const corsOrigins: string[] = configService.get<string[]>("app.corsOrigins") || [];

  app.enableCors({
    origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
      // Allow all origins in development
      if (nodeEnv === "development") {
        callback(null, true);
        return;
      }

      if (!origin) {
        callback(null, true);
        return;
      }

      const normalizedOrigin = origin.replace(/\/$/, "").toLowerCase();
      const isAllowed = corsOrigins.some((allowedOrigin) => {
        const normalizedAllowed = allowedOrigin.replace(/\/$/, "").toLowerCase();

        if (normalizedOrigin === normalizedAllowed) return true;

        if (normalizedAllowed.startsWith("*.")) {
          const domain = normalizedAllowed.substring(2);
          return normalizedOrigin.endsWith(`.${domain}`) || normalizedOrigin === domain;
        }

        return false;
      });

      if (isAllowed) {
        callback(null, true);
      } else {
        Logger.warn(`CORS blocked origin: ${origin}`);
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "Accept",
      "X-Requested-With",
      "X-Request-Id",
      "Origin",
      "Access-Control-Request-Method",
      "Access-Control-Request-Headers",
    ],
    exposedHeaders: ["X-Request-Id", "Content-Type", "X-RateLimit-Limit", "X-RateLimit-Remaining"],
    preflightContinue: false,
    optionsSuccessStatus: 204,
    maxAge: nodeEnv === "production" ? 86400 : 600,
  });

  app.setGlobalPrefix("/api/v1");

  // Handle favicon requests silently (both with and without API prefix)
  const httpAdapter = app.getHttpAdapter();
  httpAdapter.get("/favicon.ico", (req, res) => {
    res.status(204).send();
  });
  httpAdapter.get("/api/v1/favicon.ico", (req, res) => {
    res.status(204).send();
  });

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
      exceptionFactory: (errors) => {
        const formattedErrors = errors.map((error) => ({
          field: error.property,
          message: Object.values(error.constraints || {}).join(", ") || "Validation failed",
        }));
        return new BadRequestException({
          message: "Validation failed",
          errors: formattedErrors,
        });
      },
    }),
  );

  const port = configService.get<string>("app.appPort");
  const apiBaseUrl = configService.get<string>("app.apiBaseUrl");
  Logger.log(`Server will start on port: ${port}`);

  const httpAdapterHost = app.get(HttpAdapterHost);
  app.useGlobalFilters(new AllExceptionsFilter(httpAdapterHost, configService));

  // Register global interceptors (order matters: logging -> cache -> transform)
  const reflector = app.get(Reflector);
  const redisService = app.get(RedisService);
  app.useGlobalInterceptors(
    new LoggingInterceptor(configService),
    new CacheInterceptor(redisService, reflector),
    new TransformInterceptor(),
  );

  // Setup Swagger documentation
  try {
    const swaggerPath = path.join(process.cwd(), "docs", "swagger.yaml");
    const swaggerDocument = yaml.load(fs.readFileSync(swaggerPath, "utf8")) as any;

    if (swaggerDocument.servers && swaggerDocument.servers.length > 0) {
      const devServer = swaggerDocument.servers[0];
      if (devServer.url && devServer.url.includes("localhost")) {
        devServer.url = `${apiBaseUrl}/api/v1`;
      }

      // prod server to be the one with description "Production server"
      const prodServer = swaggerDocument.servers.find((server: any) => server.description === "Production server");
      if (prodServer) {
        prodServer.url = `${apiBaseUrl}/api/v1`;
      }
    }

    // Use the YAML document directly
    SwaggerModule.setup("api/docs", app, swaggerDocument, {
      customSiteTitle: "Showcase API Documentation",
      customCss: ".swagger-ui .topbar { display: none }",
      customfavIcon: "/favicon.ico",
      swaggerOptions: {
        persistAuthorization: true,
        displayRequestDuration: true,
        filter: true,
        showExtensions: true,
        showCommonExtensions: true,
        tryItOutEnabled: true,
        // Ensure Swagger UI uses the correct server URL
        url: undefined, // Use servers from OpenAPI spec
        urls: undefined, // Use servers from OpenAPI spec
      },
    });

    Logger.log(`Swagger documentation available at http://localhost:${port}/api/docs`);
  } catch (error) {
    Logger.warn("Failed to load Swagger documentation:", error);
  }

  await app.listen(port as string);
}
bootstrap().catch((err) => {
  console.log("Error during app bootstrap: ", err);
  process.exit(1);
});
