import { brand, email, InferOutput, parse, pipe, string } from "valibot";

export const Email = pipe(string(), email(), brand("email"));
export type Email = InferOutput<typeof Email>;

export function emailFromString(emailString: string): Email {
  return parse(Email, emailString);
}