import { type InferOutput, object } from "valibot";
import { Uuid } from "../core";
import { TodoNote } from "./TodoNote";

// entity to demonstrate relations
export const TodoBulletpoint = object({
  id: Uuid,
  note: TodoNote,
});
export type TodoBulletpoint = InferOutput<typeof TodoBulletpoint>;
