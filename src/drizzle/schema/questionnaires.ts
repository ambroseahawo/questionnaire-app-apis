import { relations, sql } from "drizzle-orm";
import { boolean, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { questions } from "./questions";
import { users } from "./users";

export const questionnaires = pgTable(
  "questionnaires",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    slug: text("slug").notNull(),
    allowAnonymous: boolean("allow_anonymous").notNull().default(true),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("questionnaires_slug_idx")
      .on(table.slug)
      .where(sql`${table.deletedAt} IS NULL`),
    uniqueIndex("questionnaires_user_title_lower_idx")
      .on(table.createdBy, sql`lower(${table.title})`)
      .where(sql`${table.deletedAt} IS NULL`),
  ],
);

export const questionnairesRelations = relations(questionnaires, ({ one, many }) => ({
  creator: one(users, {
    fields: [questionnaires.createdBy],
    references: [users.id],
    relationName: "creator",
  }),
  updater: one(users, {
    fields: [questionnaires.updatedBy],
    references: [users.id],
    relationName: "updater",
  }),
  questions: many(questions),
}));

export type Questionnaire = typeof questionnaires.$inferSelect;
export type NewQuestionnaire = typeof questionnaires.$inferInsert;
