import { BadRequestException } from "@nestjs/common";
import { plainToInstance } from "class-transformer";
import { validateSync } from "class-validator";

import { sanitizeDataObject } from "./formatters";

export function validateDTO<T>(dtoClass: new () => T, metadata: unknown): string[] {
  const instance = plainToInstance(dtoClass, metadata);
  const errors = validateSync(instance as object, { whitelist: true, forbidNonWhitelisted: true });

  return errors.flatMap((e) => Object.values(e.constraints || {}).map((msg) => `[${e.property}] ${msg}`));
}

export function validateAndSanitizeDto<T extends Record<string, any>>(dtoClass: any, dto: T): T {
  const dtoErrors = validateDTO(dtoClass, dto);
  if (dtoErrors.length > 0) {
    throw new BadRequestException({
      message: "Invalid input data",
      errors: dtoErrors,
    });
  }
  return sanitizeDataObject(dto) as T;
}
