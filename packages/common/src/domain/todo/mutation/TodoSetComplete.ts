import { type InferOutput, object } from "valibot";
import { Uuid } from "../../core";

export const TodoSetComplete = object({ todoId: Uuid });

export type TodoSetComplete = InferOutput<typeof TodoSetComplete>;