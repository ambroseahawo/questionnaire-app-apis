import { Request, Response } from "express";

import { NoCache } from "@/common/interceptors/cache.interceptor";
import { AuthGuard } from "@/modules/auth/auth.guard";
import { LoginDto } from "@/modules/auth/dto/auth.dto";
import { AuthService } from "@/modules/auth/services/auth.service";
import { AUTH_RATE_LIMIT } from "@/utils/constants";
import {
  Body,
  ClassSerializerInterceptor,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";

@Controller("auth")
@UseInterceptors(ClassSerializerInterceptor)
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("login")
  @Throttle({ default: { limit: AUTH_RATE_LIMIT.LOGIN_LIMIT, ttl: AUTH_RATE_LIMIT.TTL } })
  async login(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Body() loginDto: LoginDto) {
    return await this.authService.login(loginDto, req, res);
  }

  @Post("refresh")
  @UseGuards(AuthGuard)
  @Throttle({ default: { limit: AUTH_RATE_LIMIT.REFRESH_LIMIT, ttl: AUTH_RATE_LIMIT.TTL } })
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return await this.authService.refreshSession(req, res);
  }

  @Post("logout")
  @UseGuards(AuthGuard)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return await this.authService.logout(req, res);
  }

  @Post("logout-all")
  @UseGuards(AuthGuard)
  async logoutAllDevices(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    return await this.authService.logoutAllDevices(req, res);
  }

  @Get("me")
  @NoCache()
  @UseGuards(AuthGuard)
  async getCurrentUser(@Req() req: Request) {
    return await this.authService.getCurrentUser(req);
  }
}
