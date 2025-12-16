import { Global, Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";

import { DatabaseModule } from "@/shared/database/database.module";

import { AuthController } from "@/modules/auth/auth.controller";
import { AuthGuard } from "@/modules/auth/auth.guard";
import { AuthService } from "@/modules/auth/services/auth.service";
import { SessionService } from "@/modules/auth/services/session.service";

@Global()
@Module({
  imports: [ConfigModule, DatabaseModule],
  providers: [AuthService, AuthGuard, SessionService],
  controllers: [AuthController],
  exports: [AuthService, SessionService, AuthGuard],
})
export class AuthModule {}
