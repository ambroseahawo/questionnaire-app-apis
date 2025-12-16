import { Request } from "express";

import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";

import { SessionException } from "@/common/exceptions";
import { SessionService } from "@/modules/auth/services/session.service";

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly sessionService: SessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const sessionId = request.cookies?.["session_id"];

    if (!sessionId) {
      throw new SessionException();
    }

    const forwardedFor = request.headers["x-forwarded-for"];
    const ip = forwardedFor
      ? (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor).split(",")[0].trim()
      : request.ip;
    const userAgent = request.headers["user-agent"];

    if (!ip || !userAgent) {
      throw new SessionException();
    }

    const session = await this.sessionService.validateSession(sessionId, ip, userAgent);

    if (!session || !session.valid) {
      throw new SessionException();
    }

    request["user"] = { userId: session.userId };
    request["session"] = session;

    return true;
  }
}
