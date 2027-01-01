import { brand, type InferOutput, maxLength, minLength, pipe, string } from "valibot";

export const TodoNote = pipe(string(), minLength(2), maxLength(1024), brand("TodoNote"));
export type TodoNote = InferOutput<typeof TodoNote>;