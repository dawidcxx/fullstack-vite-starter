import type { Uuid } from "@the_application_name/common";
import * as sql from "drizzle-orm/pg-core";
import { usersTable } from "@/features/auth/users/usersTable";

export const todosTable = sql.pgTable(
  "todos",
  {
    id: sql.uuid("id").defaultRandom().primaryKey().$type<Uuid>(),
    userId: sql
      .uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" })
      .$type<Uuid>(),
    content: sql.text("content").notNull().default(""),
    completed: sql.boolean("completed").notNull().default(false),
    createdAt: sql.timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [sql.index("todos_user_id_idx").on(table.userId)],
);

export type DbTodo = typeof todosTable.$inferSelect;