import { inject, injectable } from "@needle-di/core";
import { assertNotNull, Todo, TodoBulletpoint, TodoNote, Uuid } from "@the_application_name/common";
import { and, eq, inArray, sql } from "drizzle-orm";
import { parse } from "valibot";
import { NotFoundError } from "valiql/common";
import { DB, type DrizzleDb } from "@/shared/Db";
import { type DbTodoBulletpoint, todoBulletpointsTable } from "./model/todoBulletpointsTable";
import { type DbTodo, todosTable } from "./model/todosTable";

@injectable()
export class TodosService {
  constructor(private readonly db: DrizzleDb = inject(DB)) {}

  async getAllForUser(userId: Uuid): Promise<Todo[]> {
    const todos = await this.db
      .select()
      .from(todosTable)
      .where(eq(todosTable.userId, userId))
      .orderBy(todosTable.createdAt, todosTable.id);
    return todos.map(mapTodo);
  }

  async resolveBulletpoints(
    userId: Uuid,
    todoIds: Set<Uuid>,
  ): Promise<Map<Uuid, TodoBulletpoint[]>> {
    const bulletpointsByTodo = new Map<Uuid, TodoBulletpoint[]>();
    if (todoIds.size === 0) return bulletpointsByTodo;

    const rows = await this.db
      .select({ bulletpoint: todoBulletpointsTable })
      .from(todoBulletpointsTable)
      .innerJoin(todosTable, eq(todoBulletpointsTable.todoId, todosTable.id))
      .where(and(eq(todosTable.userId, userId), inArray(todosTable.id, [...todoIds])))
      .orderBy(todoBulletpointsTable.id);
    for (const { bulletpoint: row } of rows) {
      const bulletpoint = mapBulletpoint(row);
      const group = bulletpointsByTodo.get(row.todoId);
      if (group) group.push(bulletpoint);
      else bulletpointsByTodo.set(row.todoId, [bulletpoint]);
    }
    return bulletpointsByTodo;
  }

  async addTodo(userId: Uuid, content: TodoNote): Promise<Todo> {
    const [inserted] = await this.db
      .insert(todosTable)
      .values({
        userId,
        content,
      })
      .returning();
    assertNotNull(inserted, "addTodo#inserted");
    return mapTodo(inserted);
  }

  async setCompleted(userId: Uuid, todoId: Uuid, completed: boolean): Promise<Todo> {
    const [updated] = await this.db
      .update(todosTable)
      .set({ completed })
      .where(and(eq(todosTable.userId, userId), eq(todosTable.id, todoId)))
      .returning();
    if (!updated) throw new NotFoundError(`Todo with id '${todoId}' not found`);
    return mapTodo(updated);
  }

  async addBulletpoint(userId: Uuid, todoId: Uuid, note: TodoNote): Promise<TodoBulletpoint> {
    const [inserted] = await this.db
      .insert(todoBulletpointsTable)
      .select(
        this.db
          .select({
            id: sql<Uuid>`gen_random_uuid()`.as("id"),
            todoId: todosTable.id,
            note: sql<string>`${note}::text`.as("note"),
          })
          .from(todosTable)
          .where(and(eq(todosTable.userId, userId), eq(todosTable.id, todoId))),
      )
      .returning();
    if (!inserted) throw new NotFoundError(`Todo with id '${todoId}' not found`);
    return mapBulletpoint(inserted);
  }

  async deleteBulletpoint(userId: Uuid, todoBulletId: Uuid): Promise<void> {
    const ownedTodoIds = this.db
      .select({ id: todosTable.id })
      .from(todosTable)
      .where(eq(todosTable.userId, userId));
    const [deleted] = await this.db
      .delete(todoBulletpointsTable)
      .where(
        and(
          eq(todoBulletpointsTable.id, todoBulletId),
          inArray(todoBulletpointsTable.todoId, ownedTodoIds),
        ),
      )
      .returning({ id: todoBulletpointsTable.id });
    if (!deleted) throw new NotFoundError(`Bullet point with id '${todoBulletId}' not found`);
  }
}

function mapTodo(dbTodo: DbTodo): Todo {
  return {
    id: dbTodo.id,
    completed: dbTodo.completed,
    content: parse(TodoNote, dbTodo.content),
    createdAt: dbTodo.createdAt,
  };
}

function mapBulletpoint(row: DbTodoBulletpoint): TodoBulletpoint {
  return { id: row.id, note: parse(TodoNote, row.note) };
}