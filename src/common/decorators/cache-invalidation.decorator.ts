import { SetMetadata } from "@nestjs/common";

export const INVALIDATE_CACHE_KEY = "invalidate-cache";

export const InvalidateCache = (patterns: string | string[]) =>
  SetMetadata(INVALIDATE_CACHE_KEY, Array.isArray(patterns) ? patterns : [patterns]);
