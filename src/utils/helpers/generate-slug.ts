import { Database } from "@/shared/database/services/database.service";
import { and, like, ne, SQL, sql } from "drizzle-orm";

export interface GenerateUniqueSlugOptions {
  excludeId?: string;
  tx?: Database;
}

export interface GenerateUniqueSlugParams {
  table: any;
  slugColumn: any;
  idColumn: any;
  baseSlug: string;
  db: Database;
  checkSlugExists: (slug: string, options?: GenerateUniqueSlugOptions) => Promise<boolean>;
  options?: GenerateUniqueSlugOptions;
}

export async function generateUniqueSlug(params: GenerateUniqueSlugParams): Promise<string> {
  const { table, slugColumn, idColumn, baseSlug, db, checkSlugExists, options } = params;
  const { excludeId, tx } = options || {};
  const database = tx ?? db;

  const baseSlugExists = await checkSlugExists(baseSlug, { tx, excludeId });

  if (!baseSlugExists) {
    return baseSlug;
  }

  const escapedBaseSlug = baseSlug.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = `${baseSlug}-%`;
  const regexPattern = `^${escapedBaseSlug}-[0-9]+$`;

  const conditions: (SQL<unknown> | undefined)[] = [like(slugColumn, pattern), sql`${slugColumn} ~ '${regexPattern}'`];

  if (excludeId) {
    conditions.push(ne(idColumn, excludeId));
  }

  const validConditions = conditions.filter((c): c is SQL<unknown> => c !== undefined);
  const whereClause = validConditions.length > 0 ? and(...validConditions) : undefined;

  const existingSlugs = await database.select({ slug: slugColumn }).from(table).where(whereClause);

  let maxNumber = 0;

  for (const row of existingSlugs) {
    const match = row.slug.match(new RegExp(`^${escapedBaseSlug}-(\\d+)$`));
    if (match) {
      const number = parseInt(match[1], 10);
      if (number > maxNumber) {
        maxNumber = number;
      }
    }
  }

  const candidateSlug = `${baseSlug}-${maxNumber + 1}`;
  const candidateExists = await checkSlugExists(candidateSlug, { tx, excludeId });

  if (!candidateExists) {
    return candidateSlug;
  }

  let slugAppendNumber = maxNumber + 2;
  const maxAttempts = 10;
  let counter = 0;

  while (counter < maxAttempts) {
    const uniqueSlug = `${baseSlug}-${slugAppendNumber}`;
    const existing = await checkSlugExists(uniqueSlug, { tx, excludeId });

    if (!existing) {
      return uniqueSlug;
    }

    slugAppendNumber++;
    counter++;
  }

  throw new Error("Unique slug failed");
}
