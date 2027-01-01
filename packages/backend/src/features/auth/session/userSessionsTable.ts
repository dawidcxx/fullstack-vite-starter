import type { Uuid } from "@the_application_name/common";
import * as sql from "drizzle-orm/pg-core";
import { usersTable } from "../users/usersTable";

export const userSessionsTable = sql.pgTable(
  "user_sessions",
  {
    sessionId: sql.text("session_id").primaryKey(),
    userId: sql
      .uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" })
      .$type<Uuid>(),
    expiresAt: sql.timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [sql.index("user_sessions_user_id_idx").on(table.userId)],
);

export type DbUserSession = typeof userSessionsTable.$inferSelect;