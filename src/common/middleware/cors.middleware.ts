import { Injectable, Logger, NestMiddleware } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { NextFunction, Request, Response } from "express";

@Injectable()
export class CorsMiddleware implements NestMiddleware {
  private readonly logger = new Logger(CorsMiddleware.name);

  constructor(private readonly configService: ConfigService) {}

  use(req: Request, res: Response, next: NextFunction) {
    const nodeEnv = this.configService.get<string>("app.nodeEnv");
    const origin = req.headers.origin;
    const corsOrigins = this.configService.get<string[]>("app.corsOrigins") || [];

    if (nodeEnv !== "development" && origin) {
      const forwardedFor = req.headers["x-forwarded-for"];
      const ip = forwardedFor
        ? (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor).split(",")[0].trim()
        : req.ip || "unknown";
      const userAgent = req.headers["user-agent"] || "unknown";
      const method = req.method;
      const url = req.originalUrl || req.url;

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

      if (!isAllowed) {
        this.logger.warn(`CORS violation: ${method} ${url} - Origin: ${origin} - IP: ${ip} - User-Agent: ${userAgent}`);
      } else if (method === "OPTIONS") {
        this.logger.debug(`CORS preflight: ${origin} - IP: ${ip}`);
      }
    }

    next();
  }
}
