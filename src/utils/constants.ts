export const CACHE = {
  DEFAULT_TTL: 180, // seconds
} as const;

export const RATE_LIMIT = {
  DEFAULT_TTL: 60000, // milliseconds (60 seconds)
  DEFAULT_LIMIT: 60, // requests per TTL window
} as const;

export const AUTH_RATE_LIMIT = {
  LOGIN_LIMIT: 5, // login attempts per minute
  REFRESH_LIMIT: 10, // refresh attempts per minute
  TTL: 60000, // milliseconds (60 seconds)
} as const;

export const UPLOAD = {
  RATE_TTL: 60000, // milliseconds (60 seconds)
  FILE_UPLOAD_LIMIT: 5, // uploads per TTL window
} as const;

export const PAGINATION = {
  DEFAULT_OFFSET_LIMIT: 10,
  MAX_LIMIT: 100,
  DEFAULT_ORDER_BY: "createdAt",
  DEFAULT_ORDER_DIRECTION: "desc" as const,
} as const;

export const DB_MAX_ATTEMPTS = 2;
export const DB_RETRY_DELAY = 100;

export const STORAGE = {
  MAX_FILE_SIZE: 10 * 1024 * 1024,
  ALLOWED_IMAGE_TYPES: ["image/jpeg", "image/png", "image/gif", "image/webp"],
  DEFAULT_PATH_PREFIX: "images",
} as const;
