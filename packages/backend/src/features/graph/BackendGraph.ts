import { inject, injectable } from "@needle-di/core";
import { theApplicationNameGraph, type UserDetails } from "@the_application_name/common";
import { implement } from "valiql/server";
import { TodosService } from "../todos/TodosService";

@injectable()
export class BackendGraph {
  constructor(private readonly todosService: TodosService = inject(TodosService)) {}

  public getGraph() {
    return implement<typeof theApplicationNameGraph, UserDetails>(theApplicationNameGraph, {
      nodes: {
        todo: {
          bulletPoints: (parents, { context: user }) =>
            this.todosService.resolveBulletpoints(user.id, new Set(parents.map(({ id }) => id))),
        },
      },
      query: {
        me: ({ context: user }) => user,
        todos: ({ context: user }) => this.todosService.getAllForUser(user.id),
      },
      mutation: {
        todo: {
          add: ({ content }, { context: user }) => this.todosService.addTodo(user.id, content),
          setComplete: ({ todoId }, { context: user }) =>
            this.todosService.setCompleted(user.id, todoId, true),
          setUncomplete: ({ todoId }, { context: user }) =>
            this.todosService.setCompleted(user.id, todoId, false),
          addBullet: ({ todoId, note }, { context: user }) =>
            this.todosService.addBulletpoint(user.id, todoId, note),
          delBullet: async ({ todoBulletId }, { context: user }) => {
            await this.todosService.deleteBulletpoint(user.id, todoBulletId);
            return {};
          },
        },
      },
    });
  }
}