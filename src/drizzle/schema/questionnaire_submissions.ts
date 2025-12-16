import { relations, sql } from "drizzle-orm";
import { boolean, check, index, numeric, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { submissionStatusEnum } from "./common";
import { questionResponses } from "./question_responses";
import { questionnaires } from "./questionnaires";
import { users } from "./users";

export const questionnaireSubmissions = pgTable(
  "questionnaire_submissions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    questionnaireId: uuid("questionnaire_id")
      .notNull()
      .references(() => questionnaires.id, { onDelete: "cascade" }),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    sessionId: text("session_id"),
    isAnonymous: boolean("is_anonymous").notNull().default(false),
    status: submissionStatusEnum("status").notNull().default("draft"),
    totalScore: numeric("total_score", { precision: 10, scale: 2 }),
    maxPossibleScore: numeric("max_possible_score", { precision: 10, scale: 2 }),
    startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("submissions_questionnaire_id_idx").on(table.questionnaireId),
    index("submissions_user_id_idx").on(table.userId),
    index("submissions_session_id_idx").on(table.sessionId),
    index("submissions_status_idx").on(table.status),
    index("submissions_is_anonymous_idx").on(table.isAnonymous),
    // Constraint: If isAnonymous is true, both userId and sessionId must be null
    check(
      "submissions_anonymous_constraint",
      sql`(${table.isAnonymous} = false) OR (${table.userId} IS NULL AND ${table.sessionId} IS NULL)`,
    ),
    // Note: Cross-table constraint (isAnonymous can only be true if questionnaire.allowAnonymous is true)
  ],
);

export const questionnaireSubmissionsRelations = relations(questionnaireSubmissions, ({ one, many }) => ({
  questionnaire: one(questionnaires, {
    fields: [questionnaireSubmissions.questionnaireId],
    references: [questionnaires.id],
  }),
  user: one(users, {
    fields: [questionnaireSubmissions.userId],
    references: [users.id],
  }),
  responses: many(questionResponses),
}));
