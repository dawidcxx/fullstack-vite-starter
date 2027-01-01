import { type InferOutput, object } from "valibot";
import { Uuid } from "../../core";

export const TodoSetUncomplete = object({ todoId: Uuid });

export type TodoSetUncomplete = InferOutput<typeof TodoSetUncomplete>;