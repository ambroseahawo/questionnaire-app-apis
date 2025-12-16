import * as bcrypt from "bcrypt";

import { Request, Response } from "express";

import { BadRequestException, Injectable, Logger, UnauthorizedException } from "@nestjs/common";
import { eq } from "drizzle-orm";

import { SessionException } from "@/common/exceptions";
import { users } from "@/schema";
import { DatabaseService } from "@/shared/database/services/database.service";
import { mapDatabaseError } from "@/utils/helpers/database-error-mapper";

import { LoginDto } from "@/modules/auth/dto/auth.dto";
import { SessionService } from "@/src/modules/auth/services/session.service";

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly SESSION_COOKIE_NAME = "session_id";
  private readonly SESSION_TTL_SECONDS = 7200; // 120 minutes

  constructor(
    private readonly databaseService: DatabaseService,
    private readonly sessionService: SessionService,
  ) {}

  protected get db(): DatabaseService["db"] {
    return this.databaseService.db;
  }

  async login(loginDto: LoginDto, req: Request, res: Response) {
    const forwardedFor = req.headers["x-forwarded-for"];
    const ip = forwardedFor
      ? (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor).split(",")[0].trim()
      : req.ip;
    if (!ip) throw new BadRequestException("Invalid request");

    const userAgent = req.headers["user-agent"];
    if (!userAgent) throw new BadRequestException("Invalid request");

    const user = await this.validateUser(loginDto.email, loginDto.password);
    if (!user) {
      throw new UnauthorizedException("Invalid email or password");
    }

    const { sessionId, cookieOptions } = await this.sessionService.createSession(
      user.id,
      ip,
      userAgent,
      this.SESSION_TTL_SECONDS,
    );

    res.cookie(this.SESSION_COOKIE_NAME, sessionId, cookieOptions);
    this.logger.log(`User ${user.id} logged in from ${ip}`);
    return { user };
  }

  async refreshSession(req: Request, res: Response) {
    const forwardedFor = req.headers["x-forwarded-for"];
    const ip = forwardedFor
      ? (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor).split(",")[0].trim()
      : req.ip;
    if (!ip) throw new SessionException();

    const userAgent = req.headers["user-agent"];
    if (!userAgent) throw new SessionException();

    const sessionId = req.cookies?.[this.SESSION_COOKIE_NAME];
    if (!sessionId) throw new SessionException();

    const session = await this.sessionService.validateSession(sessionId, ip, userAgent);
    if (!session || !session.valid) {
      throw new SessionException();
    }

    const { sessionId: newSessionId, cookieOptions } = await this.sessionService.createSession(
      session.userId,
      ip,
      userAgent,
      this.SESSION_TTL_SECONDS,
    );

    await this.sessionService.invalidateSession(sessionId);
    res.cookie(this.SESSION_COOKIE_NAME, newSessionId, cookieOptions);

    return { userId: session.userId };
  }

  async logout(req: Request, res: Response) {
    const sessionId = req.cookies?.[this.SESSION_COOKIE_NAME];
    if (!sessionId) {
      throw new SessionException();
    }

    await this.sessionService.invalidateSession(sessionId);
    res.clearCookie(this.SESSION_COOKIE_NAME);
    return { message: "Logged out successfully" };
  }

  async logoutAllDevices(req: Request, res: Response) {
    const forwardedFor = req.headers["x-forwarded-for"];
    const ip = forwardedFor
      ? (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor).split(",")[0].trim()
      : req.ip;
    if (!ip) throw new SessionException();

    const userAgent = req.headers["user-agent"];
    if (!userAgent) throw new SessionException();

    const sessionId = req.cookies?.[this.SESSION_COOKIE_NAME];
    if (!sessionId) throw new SessionException();

    const session = await this.sessionService.validateSession(sessionId, ip, userAgent);
    if (!session || !session.valid) {
      throw new SessionException();
    }

    await this.sessionService.invalidateAllUserSessions(session.userId);
    res.clearCookie(this.SESSION_COOKIE_NAME);
    return { message: "Logged out from all devices" };
  }

  async getCurrentUser(req: Request) {
    const forwardedFor = req.headers["x-forwarded-for"];
    const ip = forwardedFor
      ? (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor).split(",")[0].trim()
      : req.ip;
    if (!ip) throw new SessionException();

    const userAgent = req.headers["user-agent"];
    if (!userAgent) throw new SessionException();

    const sessionId = req.cookies?.[this.SESSION_COOKIE_NAME];
    if (!sessionId) throw new SessionException();

    const session = await this.sessionService.validateSession(sessionId, ip, userAgent);
    if (!session || !session.valid) {
      throw new SessionException();
    }

    try {
      const user = await this.db.select().from(users).where(eq(users.id, session.userId)).limit(1);
      if (user.length === 0) {
        throw new SessionException();
      }
      const { passwordHash, ...userData } = user[0];
      return { user: userData };
    } catch (error) {
      if (error instanceof SessionException) {
        throw error;
      }
      throw mapDatabaseError(error, { userId: session.userId });
    }
  }

  async validateUser(email: string, loginPassword: string): Promise<any> {
    try {
      const user = await this.db.select().from(users).where(eq(users.email, email)).limit(1);

      if (user.length > 0 && (await bcrypt.compare(loginPassword, user[0].passwordHash))) {
        const { passwordHash, ...result } = user[0];
        return result;
      }

      return null;
    } catch (error) {
      throw mapDatabaseError(error, { email });
    }
  }
}
