import { inject, injectable } from "@needle-di/core";
import {
  assertNotNull,
  type CreateTodoRequest,
  type TodoParams,
  type TodoResponse,
} from "@the_application_name/common";
import { eq, sql } from "drizzle-orm";
import { DB, type DrizzleDb } from "@/shared/Db";
import { TodoNotFoundError } from "./error/todosErrors";
import { type DbTodo, todosTable } from "./model/todosTable";

@injectable()
export class TodosService {
  constructor(private readonly db: DrizzleDb = inject(DB)) {}

  async getAll(): Promise<TodoResponse[]> {
    const dbTodos = await this.db
      .select()
      .from(todosTable)
      .orderBy(todosTable.createdAt, todosTable.id);
    return dbTodos.map(toTodoResponse);
  }

  async create(input: CreateTodoRequest): Promise<TodoResponse> {
    const [inserted] = await this.db
      .insert(todosTable)
      .values({ content: input.content })
      .returning();
    assertNotNull(inserted, "inserted");
    return toTodoResponse(inserted);
  }

  async update({ id }: TodoParams): Promise<TodoResponse> {
    const updated = await this.db
      .update(todosTable)
      .set({ completed: sql`NOT ${todosTable.completed}` })
      .where(eq(todosTable.id, id))
      .returning();
    if (updated.length === 0) {
      throw new TodoNotFoundError({ id });
    }
    assertNotNull(updated[0], "updated[0]");
    return toTodoResponse(updated[0]);
  }
}

function toTodoResponse(dbTodo: DbTodo): TodoResponse {
  return {
    id: dbTodo.id,
    content: dbTodo.content,
    completed: dbTodo.completed,
    createdAt: dbTodo.createdAt.toISOString(),
  };
}
