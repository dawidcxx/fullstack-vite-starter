import { type InferOutput, object } from "valibot";
import { Uuid } from "../../core";
import { TodoNote } from "../TodoNote";

export const TodoAddBullet = object({ todoId: Uuid, note: TodoNote });

export type TodoAddBullet = InferOutput<typeof TodoAddBullet>;