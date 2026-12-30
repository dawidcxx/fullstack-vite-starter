import { oc } from "@orpc/contract";
import { openapi } from "@orpc/openapi";
import { array, InferOutput, isoTimestamp, minLength, object, pipe, string } from "valibot";
import { Uuid } from "../domain/core/Uuid";
import { Todo } from "../domain/todo/Todo";

export const TodoResponse = object({
  ...Todo.entries,
  createdAt: pipe(string(), isoTimestamp()),
});

export const TodoListResponse = object({
  todos: array(TodoResponse),
});

export const CreateTodoRequest = object({
  content: pipe(string(), minLength(1)),
});

export const TodoParams = object({
  id: Uuid,
});

export const todosContract = {
  list: oc.meta(openapi({ method: "GET", path: "/todos" })).output(TodoListResponse),
  create: oc
    .meta(
      openapi({
        method: "POST",
        path: "/todos",
        inputStructure: "detailed",
        successStatus: 201,
      }),
    )
    .input(object({ body: CreateTodoRequest }))
    .output(TodoResponse),
  toggle: oc
    .meta(openapi({ method: "PATCH", path: "/todos/{id}/toggle", inputStructure: "detailed" }))
    .input(object({ params: TodoParams }))
    .output(TodoResponse)
    .errors({ NOT_FOUND: { data: TodoParams } }),
};

export type TodoResponse = InferOutput<typeof TodoResponse>;
export type TodoListResponse = InferOutput<typeof TodoListResponse>;
export type CreateTodoRequest = InferOutput<typeof CreateTodoRequest>;
export type TodoParams = InferOutput<typeof TodoParams>;
