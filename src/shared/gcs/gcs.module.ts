import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";

import { GcsConnectionService } from "./services/gcs-connection.service";
import { GoogleCloudStorageService } from "./services/google-cloud-storage.service";

@Module({
  imports: [ConfigModule],
  providers: [GcsConnectionService, GoogleCloudStorageService],
  exports: [GcsConnectionService, GoogleCloudStorageService],
})
export class GcsModule {}
