import { describe, expect, it } from "bun:test";
import { getIntegrationTestContext } from "./utils/integrationTestContext";

describe("Todos graph", () => {
  it("serves private todos and bullet points to their signed-in owner", async () => {
    const { clients } = await getIntegrationTestContext();
    const { user, admin } = clients.byRole;
    const { add, setComplete, setUncomplete, addBullet, delBullet } = user.mutation.todo;
    const list = () => user.query.todos({ edges: { bulletPoints: {} } });

    await expect(clients.unauthenticated.query.todos({})).rejects.toMatchObject({ status: 401 });
    await expect(
      clients.unauthenticated.mutation.todo.add({ content: "Anonymous" }),
    ).rejects.toMatchObject({ status: 401 });
    await expect(add({ content: "" })).rejects.toMatchObject({
      code: "INVALID_REQUEST",
    });
    const todo = await add({ content: "HTTP todo" });
    const emptyTodo = await add({ content: "No bullets" });
    const adminTodo = await admin.mutation.todo.add({ content: "Admin's todo" });
    const adminTodos = await admin.query.todos({});
    expect(adminTodos).toContainEqual(adminTodo);
    expect(adminTodos.map(({ id }) => id)).not.toContain(todo.id);
    expect(todo.completed).toBe(false);
    expect(todo.createdAt).toBeInstanceOf(Date);

    const input = { todoId: todo.id };
    expect(await setComplete(input)).toMatchObject({ id: todo.id, completed: true });
    expect(await setComplete(input)).toMatchObject({ id: todo.id, completed: true });
    expect(await setUncomplete(input)).toMatchObject({ id: todo.id, completed: false });

    await expect(addBullet({ ...input, note: "" })).rejects.toMatchObject({
      code: "INVALID_REQUEST",
    });
    const bullet = await addBullet({ ...input, note: "First bullet" });
    const otherBullet = await addBullet({ ...input, note: "Second bullet" });
    await expect(admin.mutation.todo.setComplete(input)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(admin.mutation.todo.setUncomplete(input)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      admin.mutation.todo.addBullet({ ...input, note: "Not mine" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(admin.mutation.todo.delBullet({ todoBulletId: bullet.id })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    expect(await list()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: todo.id,
          bulletPoints: expect.arrayContaining([bullet, otherBullet]),
        }),
        expect.objectContaining({ id: emptyTodo.id, bulletPoints: [] }),
      ]),
    );

    expect(await delBullet({ todoBulletId: bullet.id })).toEqual({});
    const remaining = await list();
    expect(remaining.map(({ id }) => id)).not.toContain(adminTodo.id);
    expect(remaining).toContainEqual(
      expect.objectContaining({
        id: todo.id,
        createdAt: todo.createdAt,
        bulletPoints: [otherBullet],
      }),
    );

    const missingId = crypto.randomUUID();
    await expect(setComplete({ todoId: missingId })).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(addBullet({ todoId: missingId, note: "No parent" })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(delBullet({ todoBulletId: bullet.id })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});