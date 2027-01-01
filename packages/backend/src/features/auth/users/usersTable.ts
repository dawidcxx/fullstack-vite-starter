import type { Email, UserDetails, Uuid } from "@the_application_name/common";
import { sql as sqlExpression } from "drizzle-orm";
import * as sql from "drizzle-orm/pg-core";

export const usersTable = sql.pgTable(
  "users",
  {
    // Local user ID, e.g. "550e8400-e29b-41d4-a716-446655440000".
    id: sql.uuid("id").defaultRandom().primaryKey().$type<Uuid>(),
    // OIDC issuer (iss), e.g. "http://localhost:6662/default".
    issuer: sql.text("issuer").notNull(),
    // Account ID within that issuer (sub), e.g. "123456789".
    subject: sql.text("subject").notNull(),
    // Verified email from the provider, e.g. "alex@example.com".
    email: sql.text("email").notNull().$type<Email>(),
    // Name shown in the app, e.g. "Alex Rivera".
    displayName: sql.text("display_name").notNull(),
    createdAt: sql.timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: sql.timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    roles: sql.text("roles").array().notNull().$type<UserDetails["roles"]>().default(["ROLE_USER"]),
  },
  (table) => [
    sql.unique("users_issuer_subject_unique").on(table.issuer, table.subject),
    sql.uniqueIndex("users_email_unique_idx").on(sqlExpression`lower(${table.email})`),
  ],
);

export type DbUser = typeof usersTable.$inferSelect;