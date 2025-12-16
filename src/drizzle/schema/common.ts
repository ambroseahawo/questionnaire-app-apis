import { pgEnum } from "drizzle-orm/pg-core";

export const submissionStatusEnum = pgEnum("submission_status", ["draft", "submitted", "cancelled"]);

export const auditActionEnum = pgEnum("audit_action", ["create", "update", "delete", "restore"]);
