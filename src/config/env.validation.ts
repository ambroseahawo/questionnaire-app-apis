import { plainToInstance } from "class-transformer";
import { IsBoolean, IsNotEmpty, IsNumber, IsOptional, IsString, validateSync } from "class-validator";

class EnvironmentVariables {
  @IsNotEmpty()
  @IsString()
  NODE_ENV: string;

  @IsOptional()
  @IsString()
  API_BASE_URL?: string;

  @IsNotEmpty()
  @IsNumber()
  APP_PORT: number;

  @IsOptional()
  @IsString()
  DATABASE_URL?: string;

  @IsOptional()
  @IsString()
  DB_USERNAME: string;

  @IsOptional()
  @IsString()
  DB_PASSWORD: string;

  @IsOptional()
  @IsString()
  DB_NAME: string;

  @IsOptional()
  @IsString()
  DB_HOST: string;

  @IsOptional()
  @IsNumber()
  DB_PORT: number;

  @IsNotEmpty()
  @IsString()
  REDIS_URL: string;

  @IsOptional()
  @IsBoolean()
  DB_LOGGING: boolean;

  @IsOptional()
  @IsString()
  GCS_PROJECT_ID?: string;

  @IsOptional()
  @IsString()
  GCS_BUCKET_NAME?: string;

  @IsOptional()
  @IsString()
  GCS_BASE_URL?: string;

  @IsOptional()
  @IsString()
  GCS_KEY_FILE_PATH?: string;

  @IsOptional()
  @IsString()
  GCS_CREDENTIALS_JSON?: string;

  @IsOptional()
  @IsBoolean()
  GCS_PUBLIC_ACCESS?: boolean;

  @IsOptional()
  @IsString()
  GCS_PATH_PREFIX?: string;

  @IsOptional()
  @IsString()
  GCS_CACHE_CONTROL?: string;

  @IsOptional()
  @IsString()
  GOOGLE_CLOUD_ACCOUNT_TYPE?: string;

  @IsOptional()
  @IsString()
  GOOGLE_CLOUD_PRIVATE_KEY_ID?: string;

  @IsOptional()
  @IsString()
  GOOGLE_CLOUD_PRIVATE_KEY?: string;

  @IsOptional()
  @IsString()
  GOOGLE_CLOUD_CLIENT_EMAIL?: string;

  @IsOptional()
  @IsString()
  GOOGLE_CLOUD_CLIENT_ID?: string;

  @IsOptional()
  @IsString()
  GOOGLE_CLOUD_AUTH_URI?: string;

  @IsOptional()
  @IsString()
  GOOGLE_CLOUD_TOKEN_URI?: string;

  @IsOptional()
  @IsString()
  GOOGLE_CLOUD_AUTH_PROVIDER_CERT_URL?: string;

  @IsOptional()
  @IsString()
  GOOGLE_CLOUD_CLIENT_CERT_URL?: string;

  @IsOptional()
  @IsBoolean()
  GCS_USE_ADC?: boolean;

  @IsOptional()
  @IsString()
  CORS_ORIGINS?: string;
}

export function validate(config: Record<string, unknown>) {
  const validatedConfig = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });
  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
  });

  if (errors.length > 0) {
    throw new Error(errors.toString());
  }
  return validatedConfig;
}
