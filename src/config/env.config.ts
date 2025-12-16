import { registerAs } from "@nestjs/config";

import { STORAGE } from "@/utils/constants";

export default registerAs("app", () => ({
  nodeEnv: process.env.NODE_ENV || "development",
  apiBaseUrl: process.env.API_BASE_URL || "http://localhost:8000",
  appPort: Number(process.env.APP_PORT) || 8000,
  corsOrigins: process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(",").map((origin) => origin.trim()) : [],
  database: {
    url: process.env.DATABASE_URL,
    username: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    name: process.env.DB_NAME,
    host: process.env.DB_HOST,
    port: process.env.DB_PORT ? Number(process.env.DB_PORT) : undefined,
    logging: process.env.DB_LOGGING === "true",
  },
  redisUrl: process.env.REDIS_URL,
  storage: {
    gcs: {
      projectId: process.env.GCS_PROJECT_ID,
      bucketName: process.env.GCS_BUCKET_NAME,
      baseUrl: process.env.GCS_BASE_URL,
      pathPrefix: process.env.GCS_PATH_PREFIX || STORAGE.DEFAULT_PATH_PREFIX,
      keyFilePath: process.env.GCS_KEY_FILE_PATH,
      credentialsJson: process.env.GCS_CREDENTIALS_JSON,
      accountType: process.env.GOOGLE_CLOUD_ACCOUNT_TYPE,
      privateKeyId: process.env.GOOGLE_CLOUD_PRIVATE_KEY_ID,
      privateKey: process.env.GOOGLE_CLOUD_PRIVATE_KEY,
      clientEmail: process.env.GOOGLE_CLOUD_CLIENT_EMAIL,
      clientId: process.env.GOOGLE_CLOUD_CLIENT_ID,
      authUri: process.env.GOOGLE_CLOUD_AUTH_URI,
      tokenUri: process.env.GOOGLE_CLOUD_TOKEN_URI,
      authProviderCertUrl: process.env.GOOGLE_CLOUD_AUTH_PROVIDER_CERT_URL,
      clientCertUrl: process.env.GOOGLE_CLOUD_CLIENT_CERT_URL,
      publicAccess: process.env.GCS_PUBLIC_ACCESS === "true",
      cacheControl: process.env.GCS_CACHE_CONTROL || "public,max-age=86400",
      useAdc: process.env.GCS_USE_ADC === "true",
    },
  },
}));

export interface AppConfig {
  nodeEnv: string;
  apiBaseUrl: string;
  appPort: number;
  corsOrigins: string[];
  database: {
    url?: string;
    username?: string;
    password?: string;
    name?: string;
    host?: string;
    port?: number;
    logging: boolean;
  };
  redisUrl: string;
  storage: {
    gcs: {
      projectId?: string;
      bucketName?: string;
      baseUrl?: string;
      pathPrefix?: string;
      keyFilePath?: string;
      credentialsJson?: string;
      accountType?: string;
      privateKeyId?: string;
      privateKey?: string;
      clientEmail?: string;
      clientId?: string;
      authUri?: string;
      tokenUri?: string;
      authProviderCertUrl?: string;
      clientCertUrl?: string;
      publicAccess: boolean;
      cacheControl?: string;
      useAdc?: boolean;
    };
  };
}

export type GcsConfig = AppConfig["storage"]["gcs"];
