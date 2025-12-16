/**
 * Builds a PostgreSQL connection string from a single dbUrl (prioritized) or individual parameters.
 * Prefers dbUrl parameter, then DATABASE_URL env var, otherwise constructs from individual fields.
 *
 * @param options - Optional database connection parameters
 * @param options.dbUrl - Complete database URL (prioritized if provided)
 * @param options.username - Database username
 * @param options.password - Database password
 * @param options.host - Database host
 * @param options.port - Database port
 * @param options.database - Database name
 * @returns PostgreSQL connection string
 * @throws Error if required parameters are missing
 */
export function getDatabaseUrl(options?: {
  dbUrl?: string;
  username?: string;
  password?: string;
  host?: string;
  port?: number | string;
  database?: string;
}): string {
  // Priority 1: dbUrl parameter
  if (options?.dbUrl) {
    return options.dbUrl;
  }

  // Priority 2: DATABASE_URL environment variable
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }

  // Priority 3: Construct from individual parameters or environment variables
  const username = options?.username ?? process.env.DB_USERNAME;
  const password = options?.password ?? process.env.DB_PASSWORD;
  const host = options?.host ?? process.env.DB_HOST;
  const port = options?.port ?? process.env.DB_PORT;
  const database = options?.database ?? process.env.DB_NAME;

  if (!username || !password || !host || !port || !database) {
    throw new Error(
      "Database connection string is required. Provide either dbUrl parameter, DATABASE_URL env var, or DB_USERNAME, DB_PASSWORD, DB_HOST, DB_PORT, DB_NAME",
    );
  }

  const encodedPassword = encodeURIComponent(password);
  const portString = typeof port === "number" ? port.toString() : port;
  return `postgresql://${username}:${encodedPassword}@${host}:${portString}/${database}`;
}
