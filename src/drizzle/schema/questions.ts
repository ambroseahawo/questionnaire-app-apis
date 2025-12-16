import { relations, sql } from "drizzle-orm";
import { boolean, index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { answers } from "./answers";
import { questionnaires } from "./questionnaires";
import { users } from "./users";

export const questions = pgTable(
  "questions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    questionnaireId: uuid("questionnaire_id")
      .notNull()
      .references(() => questionnaires.id, { onDelete: "cascade" }),
    question: text("question").notNull(),
    allowsMultipleAnswers: boolean("allows_multiple_answers").notNull().default(false),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
    orderIndex: integer("order_index").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("questions_questionnaire_id_idx").on(table.questionnaireId),
    uniqueIndex("questions_unique_per_questionnaire")
      .on(table.questionnaireId, sql`lower(${table.question})`)
      .where(sql`${table.deletedAt} IS NULL`),
    index("questions_order_index_idx").on(table.questionnaireId, table.orderIndex),
  ],
);

export const questionsRelations = relations(questions, ({ one, many }) => ({
  questionnaire: one(questionnaires, {
    fields: [questions.questionnaireId],
    references: [questionnaires.id],
  }),
  creator: one(users, {
    fields: [questions.createdBy],
    references: [users.id],
    relationName: "questionCreator",
  }),
  updater: one(users, {
    fields: [questions.updatedBy],
    references: [users.id],
    relationName: "questionUpdater",
  }),
  answers: many(answers),
}));
