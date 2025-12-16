import { Storage } from "@google-cloud/storage";
import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { GcsConfig } from "@/config/env.config";
import { STORAGE } from "@/utils/constants";

export interface GcsConnectionConfig {
  storage: Storage;
  bucketName: string;
  baseUrl: string;
  pathPrefix: string;
  publicAccess: boolean;
  cacheControl: string;
}

@Injectable()
export class GcsConnectionService {
  private readonly logger = new Logger(GcsConnectionService.name);
  private readonly config: GcsConnectionConfig;

  constructor(private readonly configService: ConfigService) {
    const gcsConfig = this.configService.get<GcsConfig>("app.storage.gcs");

    if (!gcsConfig?.bucketName) {
      throw new Error(
        "GCS_BUCKET_NAME is required for file storage. Please configure it in your environment variables.",
      );
    }

    const storage = this.createStorageClient(gcsConfig);
    const bucketName = gcsConfig.bucketName;
    const baseUrl = gcsConfig.baseUrl || `https://storage.googleapis.com/${bucketName}`;
    const pathPrefix = gcsConfig.pathPrefix || STORAGE.DEFAULT_PATH_PREFIX;
    const publicAccess = gcsConfig.publicAccess ?? true;
    const cacheControl = gcsConfig.cacheControl || "public,max-age=86400";

    this.config = {
      storage,
      bucketName,
      baseUrl,
      pathPrefix,
      publicAccess,
      cacheControl,
    };

    this.logger.log(`GCS initialized with bucket: ${bucketName}, path prefix: ${pathPrefix}`);
  }

  getConfig(): GcsConnectionConfig {
    return this.config;
  }

  getStorage(): Storage {
    return this.config.storage;
  }

  getBucketName(): string {
    return this.config.bucketName;
  }

  getBaseUrl(): string {
    return this.config.baseUrl;
  }

  getPathPrefix(): string {
    return this.config.pathPrefix;
  }

  getPublicAccess(): boolean {
    return this.config.publicAccess;
  }

  getCacheControl(): string {
    return this.config.cacheControl;
  }

  private createStorageClient(gcsConfig: GcsConfig): Storage {
    const storageOptions: {
      projectId?: string;
      keyFilename?: string;
      credentials?: object;
    } = {};

    if (gcsConfig.projectId) {
      storageOptions.projectId = gcsConfig.projectId;
    }

    const authMethod = this.resolveAuthMethod(gcsConfig, gcsConfig.useAdc);
    if (authMethod === "keyFile") {
      storageOptions.keyFilename = gcsConfig.keyFilePath;
      this.logger.log("Using GCS authentication: Key file path");
    } else if (authMethod === "credentialsJson") {
      try {
        storageOptions.credentials = JSON.parse(gcsConfig.credentialsJson!);
        this.logger.log("Using GCS authentication: Credentials JSON");
      } catch (error) {
        throw new Error(
          `Failed to parse GCS credentials JSON: ${error instanceof Error ? error.message : "Unknown error"}`,
        );
      }
    } else if (authMethod === "individualFields") {
      storageOptions.credentials = this.buildCredentialsFromFields(gcsConfig);
      this.logger.log("Using GCS authentication: Individual credential fields");
    } else {
      this.logger.log("Using GCS authentication: Application Default Credentials (ADC)");
    }

    return new Storage(storageOptions);
  }

  private resolveAuthMethod(
    gcsConfig: GcsConfig,
    forceAdc?: boolean,
  ): "keyFile" | "credentialsJson" | "individualFields" | "adc" {
    if (forceAdc) {
      return "adc";
    }
    if (gcsConfig.keyFilePath) {
      return "keyFile";
    }
    if (gcsConfig.credentialsJson) {
      return "credentialsJson";
    }
    if (gcsConfig.accountType && gcsConfig.clientEmail && gcsConfig.privateKey) {
      return "individualFields";
    }
    return "adc";
  }

  private buildCredentialsFromFields(gcsConfig: GcsConfig): object {
    if (!gcsConfig.accountType || !gcsConfig.clientEmail || !gcsConfig.privateKey) {
      throw new Error("Missing required credential fields for individual field authentication");
    }

    return {
      type: gcsConfig.accountType,
      project_id: gcsConfig.projectId,
      private_key_id: gcsConfig.privateKeyId,
      private_key: gcsConfig.privateKey.replace(/\\n/g, "\n"),
      client_email: gcsConfig.clientEmail,
      client_id: gcsConfig.clientId,
      auth_uri: gcsConfig.authUri || "https://accounts.google.com/o/oauth2/auth",
      token_uri: gcsConfig.tokenUri || "https://oauth2.googleapis.com/token",
      auth_provider_x509_cert_url: gcsConfig.authProviderCertUrl || "https://www.googleapis.com/oauth2/v1/certs",
      client_x509_cert_url: gcsConfig.clientCertUrl,
    };
  }
}
