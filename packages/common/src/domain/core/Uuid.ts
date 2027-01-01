import { brand, type InferOutput, parse as vParse, pipe, safeParse, string, uuid } from "valibot";

export const Uuid = pipe(string(), uuid(), brand("Uuid"));
export type Uuid = InferOutput<typeof Uuid>;

export function generateId() {
  return uuidFromString(crypto.randomUUID());
}

export function displayShortUuid(uuid: Uuid): string {
  return `#${uuid.slice(0, 6)}`;
}

export function isUuid(inputString: string): inputString is Uuid {
  return safeParse(Uuid, inputString).success;
}

export function uuidFromString(inputString: string): Uuid {
  return vParse(Uuid, inputString);
}

export function uuidFromStringOrNull(inputString: string): Uuid | null {
  const uuid = safeParse(Uuid, inputString);
  if (uuid.success) {
    return uuid.output;
  } else {
    return null;
  }
}

export function uuidFromStringUnchecked(inputString: string): Uuid {
  return inputString as Uuid;
}