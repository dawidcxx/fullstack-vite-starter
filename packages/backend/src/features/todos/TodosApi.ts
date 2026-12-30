import { inject, injectable } from "@needle-di/core";
import { implement } from "@orpc/server";
import { todosContract } from "@the_application_name/common";
import { TodoNotFoundError } from "./error/todosErrors";
import { TodosService } from "./TodosService";

@injectable()
export class TodosApi {
  constructor(private readonly todosService: TodosService = inject(TodosService)) {}

  build() {
    const todos = implement(todosContract);

    return todos.router({
      list: todos.list.handler(async () => ({
        todos: await this.todosService.getAll(),
      })),
      create: todos.create.handler(({ input }) => this.todosService.create(input.body)),
      toggle: todos.toggle.handler(async ({ input, errors }) => {
        try {
          return await this.todosService.update(input.params);
        } catch (error) {
          if (error instanceof TodoNotFoundError) {
            throw errors.NOT_FOUND({ message: error.message, data: input.params });
          }
          throw error;
        }
      }),
    });
  }
}
