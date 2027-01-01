import { type InferOutput, object } from "valibot";
import { Uuid } from "../../core";

export const TodoDelBullet = object({ todoBulletId: Uuid });

export type TodoDelBullet = InferOutput<typeof TodoDelBullet>;