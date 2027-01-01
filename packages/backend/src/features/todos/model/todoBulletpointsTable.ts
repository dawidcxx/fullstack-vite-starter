import type { Uuid } from "@the_application_name/common";
import * as sql from "drizzle-orm/pg-core";
import { todosTable } from "./todosTable";

export const todoBulletpointsTable = sql.pgTable(
  "todo_bulletpoints",
  {
    id: sql.uuid("id").defaultRandom().primaryKey().$type<Uuid>(),
    todoId: sql
      .uuid("todo_id")
      .notNull()
      .references(() => todosTable.id, { onDelete: "cascade" })
      .$type<Uuid>(),
    note: sql.text("note").notNull(),
  },
  (table) => [sql.index("todo_bulletpoints_todo_id_idx").on(table.todoId)],
);

export type DbTodoBulletpoint = typeof todoBulletpointsTable.$inferSelect;