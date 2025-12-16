import { relations, sql } from "drizzle-orm";
import { boolean, index, numeric, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { answers } from "./answers";
import { questionnaireSubmissions } from "./questionnaire_submissions";
import { questions } from "./questions";

export const questionResponses = pgTable(
  "question_responses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    submissionId: uuid("submission_id")
      .notNull()
      .references(() => questionnaireSubmissions.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => questions.id, { onDelete: "cascade" }),
    answerId: uuid("answer_id").references(() => answers.id, { onDelete: "set null" }),
    customText: text("custom_text"), // For free-text answers if needed in the future
    score: numeric("score", { precision: 10, scale: 2 }),
    isCorrect: boolean("is_correct"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("responses_submission_id_idx").on(table.submissionId),
    index("responses_question_id_idx").on(table.questionId),
    index("responses_answer_id_idx").on(table.answerId),
    // Unique constraint: prevent duplicate answer selections for the same question in a submission
    // Note: For multi-select questions, this allows multiple rows with same submission+question but different answers
    uniqueIndex("responses_submission_question_answer_idx")
      .on(table.submissionId, table.questionId, table.answerId)
      .where(sql`${table.answerId} IS NOT NULL`),
  ],
);

export const questionResponsesRelations = relations(questionResponses, ({ one }) => ({
  submission: one(questionnaireSubmissions, {
    fields: [questionResponses.submissionId],
    references: [questionnaireSubmissions.id],
  }),
  question: one(questions, {
    fields: [questionResponses.questionId],
    references: [questions.id],
  }),
  answer: one(answers, {
    fields: [questionResponses.answerId],
    references: [answers.id],
  }),
}));
