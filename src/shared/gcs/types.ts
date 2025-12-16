export type EntityType = "company" | "campaign" | "banner";
export type CompanyFileType = "background" | "displayPicture";
export type CampaignFileType = "background";
export type BannerFileType = "image" | "thumbnail";

export interface UploadFileParams {
  file: Express.Multer.File;
  entityType: EntityType;
  entityId: string;
  fileType: CompanyFileType | CampaignFileType | BannerFileType;
}

export interface DeleteFileParams {
  filePath: string;
}

export interface GenerateFilePathParams {
  entityType: EntityType;
  entityId: string;
  fileName: string;
  fileType: CompanyFileType | CampaignFileType | BannerFileType;
}

export interface ValidateFileParams {
  file: Express.Multer.File;
  maxSize?: number;
  allowedMimeTypes?: string[];
}

export interface UploadResult {
  filePath: string;
  url: string;
}
