import { Transform } from "class-transformer";
import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from "class-validator";

import { OffsetPaginationDto } from "@/src/shared/pagination/dto/offset-pagination.dto";

export class CreateQuestionnaireDto {
  @IsString({ message: "Title must be a string" })
  @IsNotEmpty({ message: "Title is required" })
  @MinLength(3, { message: "Title must be at least 3 characters long" })
  @MaxLength(255, { message: "Title must be less than 255 characters long" })
  title: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === "true" || value === true) return true;
    if (value === "false" || value === false) return false;
    return true;
  })
  @IsBoolean()
  allowAnonymous?: boolean;
}

export class UpdateQuestionnaireDto {
  @IsString({ message: "Title must be a string" })
  @IsOptional()
  @MinLength(3, { message: "Title must be at least 3 characters long" })
  @MaxLength(255, { message: "Title must be less than 255 characters long" })
  title?: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === "true" || value === true) return true;
    if (value === "false" || value === false) return false;
    return true;
  })
  @IsBoolean()
  allowAnonymous?: boolean;
}

export class GetAllQuestionnairesDto extends OffsetPaginationDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === "true" || value === true) return true;
    if (value === "false" || value === false) return false;
    return false;
  })
  @IsBoolean()
  includeDeleted?: boolean = false;
}
