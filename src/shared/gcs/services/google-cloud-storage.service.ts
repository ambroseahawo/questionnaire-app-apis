import { BadRequestException, Injectable, Logger } from "@nestjs/common";

import { FileUploadException } from "@/common/exceptions";
import {
  DeleteFileParams,
  GenerateFilePathParams,
  UploadFileParams,
  UploadResult,
  ValidateFileParams,
} from "@/shared/gcs/types";
import { STORAGE } from "@/utils/constants";
import { GcsConnectionService } from "./gcs-connection.service";

@Injectable()
export class GoogleCloudStorageService {
  private readonly logger = new Logger(GoogleCloudStorageService.name);
  private readonly connectionService: GcsConnectionService;

  constructor(connectionService: GcsConnectionService) {
    this.connectionService = connectionService;
  }

  validateFile(params: ValidateFileParams): void {
    const { file, maxSize = STORAGE.MAX_FILE_SIZE, allowedMimeTypes = STORAGE.ALLOWED_IMAGE_TYPES } = params;

    if (!file) {
      throw new BadRequestException("File is required");
    }

    if (file.size > maxSize) {
      throw new BadRequestException(`File size exceeds maximum allowed size of ${maxSize / 1024 / 1024}MB`);
    }

    if (!(allowedMimeTypes as readonly string[]).includes(file.mimetype)) {
      throw new BadRequestException(
        `File type ${file.mimetype} is not allowed. Allowed types: ${allowedMimeTypes.join(", ")}`,
      );
    }
  }

  generateFilePath(params: GenerateFilePathParams): string {
    const { entityType, entityId, fileName, fileType } = params;
    const entityPath = entityType === "company" ? "companies" : entityType === "campaign" ? "campaigns" : "banners";
    const basePath = `${this.connectionService.getPathPrefix()}/${entityPath}`;
    const extension = this.getExtension(fileName);

    switch (entityType) {
      case "company":
        if (fileType === "background") {
          return `${basePath}/${entityId}-transparent.${extension}`;
        } else if (fileType === "displayPicture") {
          return `${basePath}/${entityId}-logo.${extension}`;
        }
        break;
      case "campaign":
        if (fileType === "background") {
          return `${basePath}/${entityId}-background.${extension}`;
        }
        break;
      case "banner":
        if (fileType === "thumbnail") {
          return `${basePath}/${entityId}-thumb.${extension}`;
        } else if (fileType === "image") {
          return `${basePath}/${entityId}.${extension}`;
        }
        break;
    }

    throw new BadRequestException(`Invalid file type ${fileType} for entity type ${entityType}`);
  }

  async uploadFile(params: UploadFileParams): Promise<UploadResult> {
    const { file, entityType, entityId, fileType } = params;

    this.validateFile({ file });

    const filePath = this.generateFilePath({ entityType, entityId, fileName: file.originalname, fileType });
    const storage = this.connectionService.getStorage();
    const bucket = storage.bucket(this.connectionService.getBucketName());
    const fileRef = bucket.file(filePath);

    const stream = fileRef.createWriteStream({
      metadata: {
        contentType: file.mimetype,
        cacheControl: this.connectionService.getCacheControl(),
      },
      public: this.connectionService.getPublicAccess(),
    });

    return new Promise((resolve, reject) => {
      stream.on("error", (error) => {
        this.logger.error(`Failed to upload file ${filePath}`, error);
        reject(new FileUploadException(`Failed to upload file: ${error.message}`, { filePath, entityType, entityId }));
      });

      stream.on("finish", () => {
        const url = this.getFileUrl(filePath);
        this.logger.log(`File uploaded successfully: ${filePath}`);
        resolve({ filePath, url });
      });

      stream.end(file.buffer);
    });
  }

  async deleteFile(params: DeleteFileParams): Promise<void> {
    const { filePath } = params;

    if (!filePath) {
      return;
    }

    try {
      const storage = this.connectionService.getStorage();
      const bucket = storage.bucket(this.connectionService.getBucketName());
      const fileRef = bucket.file(filePath);

      const [exists] = await fileRef.exists();
      if (!exists) {
        this.logger.warn(`File does not exist: ${filePath}`);
        return;
      }

      await fileRef.delete();
      this.logger.log(`File deleted successfully: ${filePath}`);
    } catch (error) {
      this.logger.error(`Failed to delete file ${filePath}`, error);
      throw new FileUploadException(
        `Failed to delete file: ${error instanceof Error ? error.message : "Unknown error"}`,
        { filePath },
      );
    }
  }

  getFileUrl(filePath: string): string {
    if (!filePath) {
      return "";
    }

    if (filePath.startsWith("http://") || filePath.startsWith("https://")) {
      return filePath;
    }

    return `${this.connectionService.getBaseUrl()}/${filePath}`;
  }

  extractFilePathFromUrl(url: string): string {
    if (!url) {
      return "";
    }

    const baseUrl = this.connectionService.getBaseUrl();
    if (!url.startsWith(baseUrl)) {
      return url;
    }

    return url.replace(baseUrl, "").replace(/^\//, "");
  }

  async fileExists(filePath: string): Promise<boolean> {
    try {
      const storage = this.connectionService.getStorage();
      const bucket = storage.bucket(this.connectionService.getBucketName());
      const fileRef = bucket.file(filePath);
      const [exists] = await fileRef.exists();
      return exists;
    } catch (error) {
      this.logger.error(`Failed to check file existence ${filePath}`, error);
      return false;
    }
  }

  private getExtension(fileName: string): string {
    const parts = fileName.split(".");
    return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : "";
  }
}
