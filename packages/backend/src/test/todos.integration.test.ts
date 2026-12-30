import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { TodoListResponse, TodoResponse } from "@the_application_name/common";
import { Hono } from "hono";
import { mount } from "hono/mount";
import { parse } from "valibot";
import { TodosService } from "@/features/todos/TodosService";
import { BackendApi } from "@/shared/BackendApi";
import { getIntegrationTestContext, type IntegrationTestCtx } from "./utils/integrationTestContext";

describe("ScoreService integration test suite", () => {
  let ctx: IntegrationTestCtx;

  beforeAll(async () => {
    ctx = await getIntegrationTestContext();
  });

  afterAll(async () => {
    await ctx.dispose();
  });

  it("returns shared DTOs from todo service operations", async () => {
    const todosService = ctx.container.get(TodosService);
    const createdTodo = await todosService.create({ content: "Hello world!1" });
    expect(parse(TodoResponse, createdTodo)).toEqual(createdTodo);
    expect(createdTodo.completed).toEqual(false);

    const todos = await todosService.getAll();
    expect(todos).toContainEqual(createdTodo);
    const toggledTodo = await todosService.update({ id: createdTodo.id });
    expect(toggledTodo).toEqual({ ...createdTodo, completed: true });
  });

  it("serves and validates the shared contract over HTTP", async () => {
    const api = new Hono().use("*", ctx.container.get(BackendApi).middleware());
    const app = new Hono().all("/api/*", mount(api.fetch));
    const create = (content: string) =>
      app.request("/api/todos", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ content }),
      });

    expect((await create("")).status).toBe(400);

    const response = await create("HTTP todo");
    expect(response.status).toBe(201);
    const created = parse(TodoResponse, await response.json());
    expect(created).toMatchObject({
      content: "HTTP todo",
      completed: false,
      createdAt: expect.any(String),
    });

    const list = await app.request("/api/todos");
    expect(list.status).toBe(200);
    expect(parse(TodoListResponse, await list.json()).todos).toContainEqual(created);

    const toggle = (id: string) => app.request(`/api/todos/${id}/toggle`, { method: "PATCH" });
    const toggled = await toggle(created.id);
    expect(toggled.status).toBe(200);
    expect(await toggled.json()).toMatchObject({ id: created.id, completed: true });

    expect((await toggle("invalid")).status).toBe(400);
    const missing = await toggle(crypto.randomUUID());
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({ code: "NOT_FOUND" });
    expect((await app.request("/api/missing")).status).toBe(404);
    expect((await app.request("/todos")).status).toBe(404);
  });
});
