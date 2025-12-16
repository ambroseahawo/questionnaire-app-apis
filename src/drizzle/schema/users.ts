import { relations } from "drizzle-orm";
import { pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { questionnaireSubmissions } from "./questionnaire_submissions";
import { questionnaires } from "./questionnaires";

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),

    profilePicture: text("profile_picture"),
    emailVerifiedAt: timestamp("email_verified_at"),

    // Timestamps
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
    deletedAt: timestamp("deleted_at"),
  },
  (table) => [uniqueIndex("users_email_unique").on(table.email)],
);

export const usersRelations = relations(users, ({ many }) => ({
  createdQuestionnaires: many(questionnaires),
  submissions: many(questionnaireSubmissions),
}));

// Types
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
