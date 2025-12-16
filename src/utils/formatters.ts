import { BadRequestException } from "@nestjs/common";

export type SanitizeOptions = {
  excludedKeys?: string[];
  removeEmpty?: boolean;
  throwOnEmpty?: boolean;
};

export function sanitizeDataObject<T extends Record<string, any>>(dto: T, options: SanitizeOptions = {}): Partial<T> {
  const { excludedKeys = ["id"], removeEmpty = false, throwOnEmpty = false } = options;

  function isEmpty(val: any): boolean {
    return (
      val === undefined || val === "" || (typeof val === "object" && val !== null && Object.keys(val).length === 0)
    );
  }

  function sanitize(value: any): any {
    if (Array.isArray(value)) {
      const arr = value.map(sanitize);
      return removeEmpty ? arr.filter((item) => !isEmpty(item)) : arr;
    }

    if (typeof value === "object" && value !== null) {
      return Object.fromEntries(
        Object.entries(value)
          .map(([key, val]) => [key, sanitize(val)])
          .filter(([key, val]) => !excludedKeys.includes(key) && (!removeEmpty || !isEmpty(val))),
      );
    }

    // Always trim whitespace around strings (not inside)
    return typeof value === "string" ? value.trim() : value;
  }

  const sanitizedData = sanitize(dto);

  if (throwOnEmpty && (typeof sanitizedData !== "object" || Object.keys(sanitizedData).length === 0)) {
    throw new BadRequestException("No valid fields provided for update");
  }

  return sanitizedData;
}

export const normalizeToArray = <T>(value: T | T[] | undefined | null): T[] => {
  if (!value) return [];

  if (Array.isArray(value)) {
    return value.length === 0 ? [] : value.filter(Boolean);
  }

  return [value];
};

export const normalizeToStringArray = (value: string | string[] | undefined | null): string[] => {
  return normalizeToArray(value);
};

export const normalizeToNumberArray = (value: number | number[] | undefined | null): number[] => {
  return normalizeToArray(value);
};

export function slugify(text: string): string {
  if (!text) {
    return "";
  }

  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\w\-]+/g, "")
    .replace(/\-\-+/g, "-")
    .replace(/^-+/, "")
    .replace(/-+$/, "");
}

export function generateUniqueSlug(baseSlug: string, existingSlugs: string[]): string {
  if (!existingSlugs.includes(baseSlug)) {
    return baseSlug;
  }

  let counter = 1;
  let uniqueSlug = `${baseSlug}-${counter}`;

  while (existingSlugs.includes(uniqueSlug)) {
    counter++;
    uniqueSlug = `${baseSlug}-${counter}`;
  }

  return uniqueSlug;
}
