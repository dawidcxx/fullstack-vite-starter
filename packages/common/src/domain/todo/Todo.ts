import { boolean, type InferOutput, object } from "valibot";
import { Uuid } from "../core";
import { JsDate } from "../core/JsDate";
import { TodoNote } from "./TodoNote";

export const Todo = object({
  id: Uuid,
  content: TodoNote,
  completed: boolean(),
  createdAt: JsDate,
});

export type Todo = InferOutput<typeof Todo>;