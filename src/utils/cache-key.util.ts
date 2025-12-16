export class CacheKeyUtil {
  static generateCacheKey(url: string, query: any, params: any): string {
    const queryString = Object.keys(query)
      .sort()
      .map((key) => `${key}=${query[key]}`)
      .join("&");
    const paramsString = Object.keys(params)
      .sort()
      .map((key) => `${key}=${params[key]}`)
      .join("&");

    const keyParts = [url];
    if (queryString) keyParts.push(queryString);
    if (paramsString) keyParts.push(paramsString);

    return `cache:${keyParts.join("?")}`;
  }

  static generateCacheKeyPattern(pattern: string, baseUrl: string, params: Record<string, any>): string {
    let resolvedPattern = pattern;

    for (const [key, value] of Object.entries(params)) {
      resolvedPattern = resolvedPattern.replace(`:${key}`, value);
    }

    const normalizedPattern = resolvedPattern.startsWith("/") ? resolvedPattern : `/${resolvedPattern}`;
    const urlPath = baseUrl.replace("/api/v1", "");

    if (urlPath === normalizedPattern) {
      return `cache:${baseUrl}*`;
    }

    return `cache:/api/v1${normalizedPattern}*`;
  }
}
