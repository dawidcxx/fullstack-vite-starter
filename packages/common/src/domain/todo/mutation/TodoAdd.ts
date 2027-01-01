import { type InferOutput, object } from "valibot";
import { TodoNote } from "../TodoNote";

export const TodoAdd = object({
  content: TodoNote,
});

export type TodoAdd = InferOutput<typeof TodoAdd>;