import * as crypto from "crypto";
import Redis from "ioredis";

import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { CookieOptions } from "express";

// Session constants
const SESSION_TTL_SECONDS = 7200; // 120 minutes
const SESSION_TTL_MS = SESSION_TTL_SECONDS * 1000;
const SESSION_ID_BYTES = 32; // 64 hex characters
const SESSION_FINGERPRINT_SEPARATOR = ":";
const REDIS_SESSION_PREFIX = "session";

export interface SessionData {
  userId: string;
  ip: string;
  userAgent: string;
  fingerprint: string;
  valid: boolean;
  createdAt: Date;
  lastAccessed: Date;
}

@Injectable()
export class SessionService {
  private readonly nodeEnv: string;

  constructor(
    private readonly configService: ConfigService,
    @Inject("REDIS_CLIENT") private readonly redis: Redis,
  ) {
    this.nodeEnv = this.configService.get("app.nodeEnv") || "development";
  }

  generateSessionId(): string {
    return crypto.randomBytes(SESSION_ID_BYTES).toString("hex");
  }

  private generateSessionFingerprint(ip: string, userAgent: string): string {
    const fingerprint = `${ip}${SESSION_FINGERPRINT_SEPARATOR}${userAgent}`;
    return crypto.createHash("sha256").update(fingerprint).digest("hex");
  }

  async createSession(
    userId: string,
    ip: string,
    userAgent: string,
    ttlSeconds: number = SESSION_TTL_SECONDS,
  ): Promise<{ sessionId: string; cookieOptions: CookieOptions }> {
    const sessionId = this.generateSessionId();
    const sessionData: SessionData = {
      userId,
      ip,
      userAgent,
      fingerprint: this.generateSessionFingerprint(ip, userAgent),
      valid: true,
      createdAt: new Date(),
      lastAccessed: new Date(),
    };

    await this.redis.setex(`${REDIS_SESSION_PREFIX}:${sessionId}`, ttlSeconds, JSON.stringify(sessionData));
    await this.redis.sadd(`user:sessions:${userId}`, sessionId);
    await this.redis.expire(`user:sessions:${userId}`, ttlSeconds);

    const isProduction = this.nodeEnv === "production";

    const cookieOptions: CookieOptions = {
      httpOnly: true, // Prevent XSS
      secure: isProduction, // HTTPS only in production
      sameSite: "lax", // CSRF protection
      maxAge: SESSION_TTL_MS,
      path: "/",
    };

    return { sessionId, cookieOptions };
  }

  async validateSession(sessionId: string, ip: string, userAgent: string): Promise<SessionData | null> {
    const data = await this.redis.get(`${REDIS_SESSION_PREFIX}:${sessionId}`);

    if (!data) return null;

    const sessionData: SessionData = JSON.parse(data);
    const currentFingerprint = this.generateSessionFingerprint(ip, userAgent);

    if (sessionData.fingerprint !== currentFingerprint) {
      await this.invalidateSession(sessionId);
      return null;
    }

    sessionData.lastAccessed = new Date();
    await this.redis.setex(`${REDIS_SESSION_PREFIX}:${sessionId}`, SESSION_TTL_SECONDS, JSON.stringify(sessionData));

    return sessionData;
  }

  async invalidateSession(sessionId: string) {
    const data = await this.redis.get(`${REDIS_SESSION_PREFIX}:${sessionId}`);
    if (data) {
      const sessionData: SessionData = JSON.parse(data);
      await this.redis.del(`${REDIS_SESSION_PREFIX}:${sessionId}`);
      await this.redis.srem(`user:sessions:${sessionData.userId}`, sessionId);
    }
  }

  async invalidateAllUserSessions(userId: string) {
    const userSessionsKey = `user:sessions:${userId}`;
    const sessionIds = await this.redis.smembers(userSessionsKey);

    if (sessionIds.length === 0) return;

    const keys = sessionIds.map((id) => `${REDIS_SESSION_PREFIX}:${id}`);
    if (keys.length > 0) {
      await this.redis.del(...keys);
      await this.redis.del(userSessionsKey);
    }
  }
}
