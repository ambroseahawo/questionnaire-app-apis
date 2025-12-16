import { Database } from "@/shared/database/services/database.service";

export interface FindCriteriaOptions {
  throwException?: boolean;
  includeDeleted?: boolean;
  tx?: Database;
  excludeId?: string;
}
