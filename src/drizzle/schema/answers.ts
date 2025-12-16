import { relations, sql } from "drizzle-orm";
import { boolean, index, integer, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { questions } from "./questions";

export const answers = pgTable(
  "answers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    weight: numeric("weight", { precision: 10, scale: 2 }).notNull(),
    isCorrect: boolean("is_correct").notNull(),
    orderIndex: integer("order_index").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("answers_question_id_idx").on(table.questionId),
    uniqueIndex("answers_unique_per_question")
      .on(table.questionId, sql`lower(${table.text})`)
      .where(sql`${table.deletedAt} IS NULL`),
    index("answers_order_index_idx").on(table.questionId, table.orderIndex),
  ],
);

export const answersRelations = relations(answers, ({ one }) => ({
  question: one(questions, {
    fields: [answers.questionId],
    references: [questions.id],
  }),
}));
